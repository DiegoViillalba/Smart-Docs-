'use server';
/**
 * @fileOverview Extracts detailed information from a receipt document.
 *
 * - extractReceiptData - A function that extracts structured data from a receipt.
 * - ExtractReceiptDataInput - The input type for the extractReceiptData function.
 * - ExtractReceiptDataOutput - The return type for the extractReceiptData function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExtractReceiptDataInputSchema = z.object({
  documentDataUri: z
    .string()
    .describe(
      "The receipt document as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type ExtractReceiptDataInput = z.infer<typeof ExtractReceiptDataInputSchema>;

const ReceiptLineItemSchema = z.object({
    descripcion: z.string().describe("Descripción del artículo."),
    cantidad: z.number().describe("Cantidad de artículos.").optional(),
    precioUnitario: z.number().describe("Precio por unidad.").optional(),
    importeLinea: z.number().describe("Importe total de la línea.").optional(),
    ivaLinea: z.number().describe("IVA de la línea.").optional(),
    categoriaInferida: z.string().describe("Categoría inferida para el artículo.").optional(),
});

const ExtractReceiptDataOutputSchema = z.object({
    fechaCompra: z.string().describe("La fecha de la compra en formato ISO 8601 (YYYY-MM-DD).").optional(),
    horaCompra: z.string().describe("La hora de la compra (HH:mm:ss).").optional(),
    comercioNombre: z.string().describe("El nombre del comercio.").optional(),
    comercioRFC: z.string().describe("El RFC del comercio.").optional(),
    montoTotal: z.number().describe("El monto total del recibo.").optional(),
    subtotal: z.number().describe("El subtotal antes de impuestos.").optional(),
    iva: z.number().describe("El monto total de IVA.").optional(),
    otrosImpuestos: z.number().describe("Otros impuestos.").optional(),
    formaPago: z.string().describe("La forma de pago (ej. 'Efectivo', 'Tarjeta de crédito', 'Transferencia').").optional(),
    referenciaPago: z.string().describe("Referencia del pago, como los últimos 4 dígitos de la tarjeta.").optional(),
    folioTicket: z.string().describe("El folio, número del ticket o folio para facturación.").optional(),
    descripcionGeneral: z.string().describe("Una descripción general de la compra.").optional(),
    lineas: z.array(ReceiptLineItemSchema).describe("Lista de artículos en el recibo.").optional(),
    ubicacionComercio: z.string().describe("La dirección o ubicación del comercio.").optional(),
    categoriaContable: z.string().describe("La categoría contable general del recibo.").optional(),
    notas: z.string().describe("Cualquier nota adicional encontrada en el recibo.").optional(),
    imagenURL: z.string().describe("URL de la imagen del recibo si está disponible.").optional(),
    confidenceScore: z.number().describe("Un puntaje de confianza (0-1) sobre la exactitud de la extracción.").optional(),
});

export type ExtractReceiptDataOutput = z.infer<typeof ExtractReceiptDataOutputSchema>;

export async function extractReceiptData(
  input: ExtractReceiptDataInput
): Promise<ExtractReceiptDataOutput> {
  return extractReceiptDataFlow(input);
}

const extractReceiptDataPrompt = ai.definePrompt({
  name: 'extractReceiptDataPrompt',
  input: {schema: ExtractReceiptDataInputSchema},
  output: {schema: ExtractReceiptDataOutputSchema},
  prompt: `You are an expert accounting assistant in Mexico. Your task is to extract structured information from the provided document, which is a sales receipt (recibo o ticket de compra).

Analyze the document carefully and extract the following fields. Pay special attention to the ticket folio ('folioTicket'), which might be labeled as "Folio para Factura", and the payment method ('formaPago'). If a field is not present, do not include it in the output. Extract all line items if available.

Document: {{media url=documentDataUri}}

Return ONLY the extracted data in the specified JSON format.
`,
});

const extractReceiptDataFlow = ai.defineFlow(
  {
    name: 'extractReceiptDataFlow',
    inputSchema: ExtractReceiptDataInputSchema,
    outputSchema: ExtractReceiptDataOutputSchema,
  },
  async input => {
    const {output} = await extractReceiptDataPrompt(input);
    return output!;
  }
);
