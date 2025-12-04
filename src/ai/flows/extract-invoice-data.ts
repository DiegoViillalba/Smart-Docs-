'use server';
/**
 * @fileOverview Extracts detailed information from an invoice document.
 *
 * - extractInvoiceData - A function that extracts structured data from an invoice.
 * - ExtractInvoiceDataInput - The input type for the extractInvoiceData function.
 * - ExtractInvoiceDataOutput - The return type for the extractInvoiceData function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExtractInvoiceDataInputSchema = z.object({
  documentDataUri: z
    .string()
    .describe(
      "The invoice document as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type ExtractInvoiceDataInput = z.infer<typeof ExtractInvoiceDataInputSchema>;

const ExtractInvoiceDataOutputSchema = z.object({
    fechaEmision: z.string().describe("La fecha de emisión del documento en formato ISO 8601 (YYYY-MM-DDTHH:mm:ss.sssZ).").optional(),
    folio: z.string().describe("El Folio Fiscal (UUID) de la factura. Este es el identificador más importante.").optional(),
    emisorRFC: z.string().describe("El RFC del emisor.").optional(),
    receptorRFC: z.string().describe("El RFC del receptor.").optional(),
    subtotal: z.number().describe("El monto del subtotal.").optional(),
    iva: z.number().describe("El monto del IVA.").optional(),
    total: z.number().describe("El monto total.").optional(),
    moneda: z.string().describe("La moneda (ej. 'MXN', 'USD').").optional(),
    formaPago: z.string().describe("La forma de pago.").optional(),
    cuentaBancaria: z.string().describe("Los últimos 4 dígitos de la cuenta bancaria, si aplica.").optional(),
    periodo: z.string().describe("El periodo contable (ej. '2025-01') si se puede inferir.").optional(),
    confidenceScore: z.number().describe("Un puntaje de confianza (0-1) sobre la exactitud de la extracción.").optional(),
});

export type ExtractInvoiceDataOutput = z.infer<typeof ExtractInvoiceDataOutputSchema>;

export async function extractInvoiceData(
  input: ExtractInvoiceDataInput
): Promise<ExtractInvoiceDataOutput> {
  return extractInvoiceDataFlow(input);
}

const extractInvoiceDataPrompt = ai.definePrompt({
  name: 'extractInvoiceDataPrompt',
  input: {schema: ExtractInvoiceDataInputSchema},
  output: {schema: ExtractInvoiceDataOutputSchema},
  prompt: `You are an expert accounting assistant in Mexico. Your task is to extract structured information from the provided document, which is an invoice (factura or CFDI).

Analyze the document carefully and extract the following fields. Pay special attention to the 'folio' field, which must be the **Folio Fiscal (UUID)**. This is a 36-character string (e.g., '123e4567-e89b-12d3-a456-426614174000'). If a field is not present, do not include it in the output.

Document: {{media url=documentDataUri}}

Return ONLY the extracted data in the specified JSON format.
`,
});

const extractInvoiceDataFlow = ai.defineFlow(
  {
    name: 'extractInvoiceDataFlow',
    inputSchema: ExtractInvoiceDataInputSchema,
    outputSchema: ExtractInvoiceDataOutputSchema,
  },
  async input => {
    const {output} = await extractInvoiceDataPrompt(input);
    return output!;
  }
);
