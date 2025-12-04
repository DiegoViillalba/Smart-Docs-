'use server';
/**
 * @fileOverview A flow for creating a new client user in Firebase.
 *
 * - createClient - A function that handles the client creation process.
 * - CreateClientInput - The input type for the createClient function.
 * - CreateClientOutput - The return type for the createClient function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { initializeApp, getApps } from 'firebase-admin/app';

const CreateClientInputSchema = z.object({
  despachoId: z.string().describe('The ID of the despacho the client belongs to.'),
  razonSocial: z.string().describe("The client's legal name."),
  rfc: z.string().describe("The client's RFC."),
  email: z.string().email().describe("The client's email for login."),
  telefono: z.string().optional().describe("The client's phone number."),
  password: z.string().min(6).describe('The password for the new client account.'),
});
export type CreateClientInput = z.infer<typeof CreateClientInputSchema>;

const CreateClientOutputSchema = z.object({
  uid: z.string().describe('The UID of the newly created client user.'),
  message: z.string().describe('A summary of the operation.'),
});
export type CreateClientOutput = z.infer<typeof CreateClientOutputSchema>;


if (getApps().length === 0) {
  initializeApp();
}

const createClientFlow = ai.defineFlow(
  {
    name: 'createClientFlow',
    inputSchema: CreateClientInputSchema,
    outputSchema: CreateClientOutputSchema,
  },
  async (input) => {
    const auth = getAuth();
    const firestore = getFirestore();

    // 1. Create user in Firebase Auth
    const userRecord = await auth.createUser({
      email: input.email,
      password: input.password,
      displayName: input.razonSocial,
    });
    
    const uid = userRecord.uid;

    // 2. Create documents in Firestore within a batch
    const batch = firestore.batch();

    const userDocRef = firestore.doc(`despachos/${input.despachoId}/usuarios/${uid}`);
    batch.set(userDocRef, {
        uid: uid,
        despachoId: input.despachoId,
        nombre: input.razonSocial,
        email: input.email,
        rol: 'cliente',
    });

    const clienteDocRef = firestore.doc(`despachos/${input.despachoId}/clientes/${uid}`);
    batch.set(clienteDocRef, {
        id: uid,
        despachoId: input.despachoId,
        razonSocial: input.razonSocial,
        rfc: input.rfc,
        email: input.email,
        telefono: input.telefono || '',
    });

    await batch.commit();

    return {
      uid: uid,
      message: `Successfully created client ${input.razonSocial} with UID ${uid}.`,
    };
  }
);


export async function createClient(
  input: CreateClientInput
): Promise<CreateClientOutput> {
  return createClientFlow(input);
}
