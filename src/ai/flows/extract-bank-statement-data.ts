'use server';
/**
 * @fileOverview Extracts detailed information from a bank statement.
 *
 * - extractBankStatementData - A function that extracts structured data from a bank statement.
 * - ExtractBankStatementDataInput - The input type for the extractBankStatementData function.
 * - ExtractBankStatementDataOutput - The return type for the extractBankStatementData function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExtractBankStatementDataInputSchema = z.object({
  documentDataUri: z
    .string()
    .describe(
      "The bank statement document as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type ExtractBankStatementDataInput = z.infer<typeof ExtractBankStatementDataInputSchema>;

const MovimientoSchema = z.object({
    fechaMovimiento: z.string().describe("Fecha de operación del movimiento en formato YYYY-MM-DD.").optional(),
    fechaValor: z.string().describe("Fecha de liquidación (fecha valor) del movimiento en formato YYYY-MM-DD si aparece.").optional(),
    descripcion: z.string().describe("Texto de descripción del movimiento, tal cual o resumido.").optional(),
    monto: z.number().describe("Monto del movimiento. Positivo para abonos/depósitos, negativo para cargos/retiros.").optional(),
    saldoPosterior: z.number().describe("Saldo de la cuenta después del movimiento, si aparece en la misma línea.").optional(),
    referencia: z.string().describe("Número de referencia, folio, cheque, SPEI, etc.").optional(),
    contraparteNombre: z.string().describe("Nombre del comercio, persona o banco contraparte.").optional(),
    contraparteCuenta: z.string().describe("Cuenta o CLABE de la contraparte si es visible.").optional(),
    categoriaInferida: z.string().describe("Categoría inferida: 'comision', 'compra', 'transferencia_recibida', 'transferencia_enviada', 'nomina', 'intereses', 'impuesto', 'otros'").optional(),
    comision: z.number().describe("Monto de la comisión si este movimiento es específicamente una comisión.").optional(),
    ivaComision: z.number().describe("IVA asociado a la comisión si está desglosado en este movimiento.").optional(),
    intereses: z.number().describe("Monto de intereses si el movimiento es un abono/cargo de intereses.").optional(),
    retencionISR: z.number().describe("Monto de retención de ISR si la línea lo muestra explícitamente.").optional(),
    retencionIVA: z.number().describe("Monto de retención de IVA si la línea lo muestra explícitamente.").optional(),
    canal: z.string().describe("Canal del movimiento: 'cajero', 'banca_movil', 'web', 'ventanilla', etc.").optional(),
    horaMovimiento: z.string().describe("Hora del movimiento en formato HH:MM si aparece.").optional(),
});

const ResumenImpuestosSchema = z.object({
    comisionesTotales: z.number().describe("Suma total de comisiones identificadas en el periodo.").optional(),
    ivaComisionesTotal: z.number().describe("Suma total del IVA de comisiones si está desglosado.").optional(),
    interesesGenerados: z.number().describe("Total de intereses a favor (ganados).").optional(),
    interesesPagados: z.number().describe("Total de intereses en contra (pagados).").optional(),
    retencionISR: z.number().describe("Total de ISR retenido por el banco en el periodo.").optional(),
    retencionIVA: z.number().describe("Total de IVA retenido por el banco en el periodo.").optional(),
});

const ExtractBankStatementDataOutputSchema = z.object({
    banco: z.string().describe("Nombre del banco (ej. 'BBVA', 'Santander', 'Citibanamex').").optional(),
    cuentaNumero: z.string().describe("Número de cuenta principal del estado de cuenta.").optional(),
    cuentaClabe: z.string().describe("CLABE interbancaria de la cuenta, si está visible.").optional(),
    cuentaTitular: z.string().describe("Nombre del titular de la cuenta.").optional(),
    moneda: z.string().describe("Moneda del estado de cuenta (ej. 'MXN', 'USD').").optional(),
    fechaInicio: z.string().describe("Fecha de inicio del periodo del estado de cuenta en formato YYYY-MM-DD.").optional(),
    fechaFin: z.string().describe("Fecha de fin del periodo del estado de cuenta en formato YYYY-MM-DD.").optional(),
    saldoInicial: z.number().describe("Saldo al inicio del periodo.").optional(),
    saldoFinal: z.number().describe("Saldo al final del periodo.").optional(),
    resumenImpuestos: ResumenImpuestosSchema.optional(),
    movimientos: z.array(MovimientoSchema).describe("Lista de todos los movimientos o transacciones del periodo."),
});

export type ExtractBankStatementDataOutput = z.infer<typeof ExtractBankStatementDataOutputSchema>;

export async function extractBankStatementData(
  input: ExtractBankStatementDataInput
): Promise<ExtractBankStatementDataOutput> {
  return extractBankStatementDataFlow(input);
}

const extractBankStatementDataPrompt = ai.definePrompt({
  name: 'extractBankStatementDataPrompt',
  input: {schema: ExtractBankStatementDataInputSchema},
  output: {schema: ExtractBankStatementDataOutputSchema},
  prompt: `You are a highly specialized accounting data extraction AI for Mexican bank statements. Your task is to meticulously analyze the provided bank statement and extract the information in the specified JSON format.

--- SPECIFIC INSTRUCTIONS ---

- ALWAYS use numbers without thousand separators and with a period as the decimal separator. Example: 1234.56
- If the statement has separate columns for charges (CARGOS) and deposits (ABONOS):
  - The 'monto' field for a CARGO must be a NEGATIVE number.
  - The 'monto' field for an ABONO must be a POSITIVE number.
- If a running balance is shown for each transaction, assign it to 'saldoPosterior'.
- If the document has multiple pages, you MUST include the transactions from ALL pages in the same 'movimientos' list.
- For dates, 'fechaMovimiento' is the primary date of the transaction (operación). 'fechaValor' is the settlement date (liquidación), use it if present.
- 'referencia' should capture any reference number, folio, check number, or tracking code available.

- "categoriaInferida": 
  - If possible, classify transactions into these simple categories: "compra", "transferencia_enviada", "transferencia_recibida", "nomina", "comision", "intereses", "impuesto", "pago_servicio", "otros".
  - If you are unsure, use null.

- Pay close attention to the summary sections to fill out the 'resumenImpuestos' object. Look for totals of commissions, VAT, interest, and tax withholdings.

Document: {{media url=documentDataUri}}

Return ONLY the extracted data in the specified JSON format.
`,
});

const extractBankStatementDataFlow = ai.defineFlow(
  {
    name: 'extractBankStatementDataFlow',
    inputSchema: ExtractBankStatementDataInputSchema,
    outputSchema: ExtractBankStatementDataOutputSchema,
  },
  async input => {
    const {output} = await extractBankStatementDataPrompt(input);
    return output!;
  }
);
