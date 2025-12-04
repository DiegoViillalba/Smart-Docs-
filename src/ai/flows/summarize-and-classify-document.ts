'use server';
/**
 * @fileOverview Summarizes and classifies document content.
 *
 * - summarizeAndClassifyDocument - A function that summarizes and classifies document content.
 * - SummarizeAndClassifyDocumentInput - The input type for the summarizeAndClassifyDocument function.
 * - SummarizeAndClassifyDocumentOutput - The return type for the summarizeAndClassifyDocument function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SummarizeAndClassifyDocumentInputSchema = z.object({
  documentDataUri: z
    .string()
    .describe(
      "The document as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type SummarizeAndClassifyDocumentInput = z.infer<typeof SummarizeAndClassifyDocumentInputSchema>;

const SummarizeAndClassifyDocumentOutputSchema = z.object({
  summary: z.string().describe('A brief summary of the document.'),
  category: z
    .string()
    .describe(
      'The category of the document (e.g., invoice, bank statement, receipt).'
    ),
});
export type SummarizeAndClassifyDocumentOutput = z.infer<typeof SummarizeAndClassifyDocumentOutputSchema>;

export async function summarizeAndClassifyDocument(
  input: SummarizeAndClassifyDocumentInput
): Promise<SummarizeAndClassifyDocumentOutput> {
  return summarizeAndClassifyDocumentFlow(input);
}

const summarizeAndClassifyDocumentPrompt = ai.definePrompt({
  name: 'summarizeAndClassifyDocumentPrompt',
  input: {schema: SummarizeAndClassifyDocumentInputSchema},
  output: {schema: SummarizeAndClassifyDocumentOutputSchema},
  prompt: `You are an expert accountant.

You will receive a document and you will need to summarize it and classify it into a category.

Categories can be: invoice, bank statement, receipt.

Document: {{media url=documentDataUri}}

Respond with a summary and a category.`,
});

const summarizeAndClassifyDocumentFlow = ai.defineFlow(
  {
    name: 'summarizeAndClassifyDocumentFlow',
    inputSchema: SummarizeAndClassifyDocumentInputSchema,
    outputSchema: SummarizeAndClassifyDocumentOutputSchema,
  },
  async input => {
    const {output} = await summarizeAndClassifyDocumentPrompt(input);
    return output!;
  }
);
