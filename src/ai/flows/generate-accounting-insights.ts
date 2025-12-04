'use server';

/**
 * @fileOverview A flow that analyzes processed accounting documents for a client and provides insights.
 *
 * - generateAccountingInsights - A function that generates accounting insights for a client.
 * - GenerateAccountingInsightsInput - The input type for the generateAccountingInsights function.
 * - GenerateAccountingInsightsOutput - The return type for the generateAccountingInsights function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateAccountingInsightsInputSchema = z.object({
  clienteId: z.string().describe('The ID of the client to generate insights for.'),
  despachoId: z.string().describe('The ID of the despacho.'),
});

export type GenerateAccountingInsightsInput = z.infer<typeof GenerateAccountingInsightsInputSchema>;

const GenerateAccountingInsightsOutputSchema = z.object({
  insights: z.string().describe('The generated accounting insights.'),
});

export type GenerateAccountingInsightsOutput = z.infer<typeof GenerateAccountingInsightsOutputSchema>;

export async function generateAccountingInsights(
  input: GenerateAccountingInsightsInput
): Promise<GenerateAccountingInsightsOutput> {
  return generateAccountingInsightsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateAccountingInsightsPrompt',
  input: {schema: GenerateAccountingInsightsInputSchema},
  output: {schema: GenerateAccountingInsightsOutputSchema},
  prompt: `You are an expert accounting advisor.
  Analyze the following accounting documents for the client with ID {{{clienteId}}} and despachoId {{{despachoId}}} to provide insights into their spending patterns, potential tax deductions, and other relevant financial information.
  Provide a concise summary of your findings.
  Focus only on insights derived directly from the provided data. Do not make assumptions or seek external information.
  Ensure the insights are relevant to businesses in Mexico.
`,
});

const generateAccountingInsightsFlow = ai.defineFlow(
  {
    name: 'generateAccountingInsightsFlow',
    inputSchema: GenerateAccountingInsightsInputSchema,
    outputSchema: GenerateAccountingInsightsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
