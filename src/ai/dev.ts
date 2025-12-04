'use server';
import { config } from 'dotenv';
config();

import '@/ai/flows/summarize-and-classify-document.ts';
import '@/ai/flows/generate-accounting-insights.ts';
import '@/ai/flows/extract-invoice-data.ts';
import '@/ai/flows/create-client.ts';
import '@/ai/flows/extract-receipt-data.ts';
import '@/ai/flows/extract-bank-statement-data.ts';
