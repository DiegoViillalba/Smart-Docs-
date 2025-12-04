'use server';
/**
 * @fileOverview A flow to create a new client user and their associated data.
 * This flow handles creating a user in Firebase Auth and then creating the
 * corresponding 'cliente' and 'usuario' documents in Firestore.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp, getApps, cert } from 'firebase-admin/app';

// Initialize Firebase Admin SDK if it hasn't been already.
if (!getApps().length) {
    const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY!);
    initializeApp({
        credential: cert(serviceAccount)
    });
}

const CreateClientInputSchema = z.object({
  despachoId: z.string().describe("The ID of the despacho the client belongs to."),
  razonSocial: z.string().describe("The legal name of the client."),
  rfc: z.string().describe("The client's RFC."),
  email: z.string().email().describe("The client's email address."),
  password: z.string().min(6).describe("The client's password (will be used for auth creation)."),
  telefono: z.string().optional().describe("The client's phone number."),
});

export type CreateClientInput = z.infer<typeof CreateClientInputSchema>;

const CreateClientOutputSchema = z.object({
  uid: z.string().describe("The new user's UID."),
  message: z.string().describe("A success message."),
});

export type CreateClientOutput = z.infer<typeof CreateClientOutputSchema>;

export async function createClient(
  input: CreateClientInput
): Promise<CreateClientOutput> {
  return createClientFlow(input);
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

    const { email, password, despachoId, razonSocial, rfc, telefono } = input;

    // 1. Create user in Firebase Authentication
    const userRecord = await auth.createUser({
      email: email,
      password: password,
      displayName: razonSocial,
    });
    
    const uid = userRecord.uid;

    // Use a batch to ensure atomic writes
    const batch = firestore.batch();

    // 2. Create the user document in the 'usuarios' subcollection
    const userDocRef = firestore.doc(`despachos/${despachoId}/usuarios/${uid}`);
    batch.set(userDocRef, {
      uid: uid,
      despachoId: despachoId,
      nombre: razonSocial,
      email: email,
      rol: 'cliente',
    });

    // 3. Create the client document in the 'clientes' subcollection
    const clienteDocRef = firestore.doc(`despachos/${despachoId}/clientes/${uid}`);
    batch.set(clienteDocRef, {
      id: uid,
      despachoId: despachoId,
      razonSocial: razonSocial,
      rfc: rfc,
      email: email,
      telefono: telefono || '',
    });

    // Commit the batch
    await batch.commit();

    return {
      uid: uid,
      message: `Successfully created client ${razonSocial} with UID ${uid}.`,
    };
  }
);
