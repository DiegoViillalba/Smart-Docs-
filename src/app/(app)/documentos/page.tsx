'use client';

import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Download, PlusCircle, Loader2, Trash2, Save, FileDown } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
  DialogTrigger
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useState, ChangeEvent, useEffect, useMemo } from 'react';
import { useFirebase, useMemoFirebase } from '@/firebase';
import { useCollection } from '@/firebase/firestore/use-collection';
import { collection, query, where, doc } from 'firebase/firestore';
import { extractInvoiceData } from '@/ai/flows/extract-invoice-data';
import { summarizeAndClassifyDocument } from '@/ai/flows/summarize-and-classify-document';
import { extractReceiptData } from '@/ai/flows/extract-receipt-data';
import { extractBankStatementData } from '@/ai/flows/extract-bank-statement-data';
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { UserProfileFetcher, UserProfile } from '@/components/dashboard/user-profile-fetcher';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import * as XLSX from 'xlsx';
import { CameraCapture } from '@/components/camera-capture';


const statusMap: {
  [key: string]: {
    text: string;
    variant: 'default' | 'secondary' | 'destructive' | 'outline';
  };
} = {
  listo: { text: 'Listo', variant: 'default' },
  procesando: { text: 'Procesando', variant: 'secondary' },
  pendiente: { text: 'Pendiente', variant: 'outline' },
  error: { text: 'Error', variant: 'destructive' },
};

const typeMap: { [key: string]: string } = {
  factura: 'Factura',
  recibo: 'Recibo',
  estado_cuenta: 'Estado de Cuenta',
  'bank statement': 'Estado de Cuenta',
  invoice: 'Factura',
  receipt: 'Recibo',
};

const formatCurrency = (value: number | null | undefined) =>
  new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(value || 0);

const formatDate = (dateString: string | undefined) => {
  if (!dateString) return 'N/A';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    return date.toISOString().split('T')[0];
  } catch (e) {
    return dateString;
  }
};

type Documento = {
  id: string;
  [key: string]: any;
};

type Cliente = {
    id: string;
    razonSocial: string;
    [key: string]: any;
}

interface DocumentsTableProps {
    documents: Documento[] | null;
    isLoading: boolean;
    isStaff: boolean;
    onRowClick: (doc: Documento) => void;
    getClientNameById: (clientId: string) => string;
}

function DocumentsTable({ documents, isLoading, isStaff, onRowClick, getClientNameById }: DocumentsTableProps) {
    return (
        <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                {isStaff && <TableHead>Cliente</TableHead>}
                <TableHead>Tipo</TableHead>
                <TableHead>Folio/Referencia</TableHead>
                <TableHead className="text-center">Estado</TableHead>
                <TableHead className="text-right">Total/Saldo Final</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                 <TableRow>
                    <TableCell colSpan={isStaff ? 6 : 5} className="text-center">
                        <div className="flex justify-center items-center p-4">
                            <Loader2 className="h-6 w-6 animate-spin" /> <span className="ml-2">Cargando documentos...</span>
                        </div>
                    </TableCell>
                 </TableRow>
              )}
              {!isLoading && documents && documents.map((doc) => {
                const statusInfo = statusMap[doc.estatusOCR] || statusMap.pendiente;
                return (
                  <TableRow
                    key={doc.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => onRowClick(doc)}
                  >
                    <TableCell>{formatDate(doc.fechaEmision || doc.fechaCompra || doc.fechaFin)}</TableCell>
                    {isStaff && <TableCell className="font-medium">{getClientNameById(doc.clienteId)}</TableCell>}
                    <TableCell>{typeMap[doc.tipo] || doc.tipo}</TableCell>
                    <TableCell className="font-mono text-xs">{doc.folio || doc.folioTicket || doc.cuentaNumero}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={statusInfo.variant} className="capitalize">
                        {statusInfo.text}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(doc.total || doc.montoTotal || doc.saldoFinal)}
                    </TableCell>
                  </TableRow>
                );
              })}
               {!isLoading && (!documents || documents.length === 0) && (
                 <TableRow>
                    <TableCell colSpan={isStaff ? 6 : 5} className="text-center">
                        No hay documentos para mostrar en esta categoría.
                    </TableCell>
                 </TableRow>
              )}
            </TableBody>
          </Table>
    );
}

const compressImage = async (file: File, maxSizeMB: number = 1): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const dataUrl = event.target?.result as string | null;

            if (!dataUrl) {
                return reject(new Error("Failed to read file as data URL."));
            }

            if (!file.type.startsWith('image/') || file.size <= maxSizeMB * 1024 * 1024) {
                // Not an image or already small enough
                resolve(dataUrl);
                return;
            }

            const img = new Image();
            img.src = dataUrl;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error('Canvas context not available.'));
                    return;
                }

                const MAX_WIDTH = 1280;
                const MAX_HEIGHT = 1280;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                ctx.drawImage(img, 0, 0, width, height);

                const compressedDataUrl = canvas.toDataURL(file.type, 0.7); // 70% quality
                resolve(compressedDataUrl);
            };
            img.onerror = () => {
                reject(new Error("Failed to load image for compression. The image might be corrupt or in an unsupported format."));
            };
        };
        reader.onerror = () => {
            reject(new Error("Failed to read the file."));
        };
    });
};

function DocumentosContent({ userProfile }: { userProfile: UserProfile }) {
  const { firestore } = useFirebase();
  const { toast } = useToast();

  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<Documento | null>(null);
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedClienteId, setSelectedClienteId] = useState<string>('');
  
  const [exportClient, setExportClient] = useState('all');
  const [exportDocType, setExportDocType] = useState('all');
  const [exportSearch, setExportSearch] = useState('');


  const despachoId = userProfile.despachoId;
  const isStaff = userProfile.rol !== 'cliente';

  const documentsQuery = useMemoFirebase(() => {
    if (!firestore || !despachoId) return null;
    let baseQuery = collection(firestore, `despachos/${despachoId}/documentos`);
    if (!isStaff) {
        return query(baseQuery, where("clienteId", "==", userProfile.uid));
    }
    return query(baseQuery);
  }, [firestore, despachoId, isStaff, userProfile.uid]);

  const clientsQuery = useMemoFirebase(() => {
    if (!firestore || !despachoId || !isStaff) return null;
    return query(collection(firestore, `despachos/${despachoId}/clientes`));
  }, [firestore, despachoId, isStaff]);

  const { data: documents, isLoading } = useCollection(documentsQuery);
  const { data: clients, isLoading: isLoadingClients } = useCollection<Cliente>(clientsQuery);
  
  useEffect(() => {
    if (selectedDoc && documents) {
      const updatedDoc = documents.find(d => d.id === selectedDoc.id);
      if (updatedDoc) {
        setSelectedDoc(updatedDoc);
      }
    }
  }, [documents, selectedDoc]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      setSelectedFile(event.target.files[0]);
    }
  };

  const handleRowClick = (doc: Documento) => {
    setSelectedDoc(doc);
    setIsDetailDialogOpen(true);
  };

  const handleSelectedDocChange = (field: string, value: any) => {
    if (selectedDoc) {
      let processedValue = value;
      const numberFields = ['subtotal', 'iva', 'total', 'confidenceScore', 'montoTotal', 'otrosImpuestos', 'precioUnitario', 'importeLinea', 'ivaLinea', 'saldoInicial', 'saldoFinal'];
      if (numberFields.includes(field)) {
        processedValue = parseFloat(value) || 0;
      }
      setSelectedDoc({ ...selectedDoc, [field]: processedValue });
    }
  };
  
  const handleUpdateDocument = () => {
    if (!selectedDoc || !firestore) return;
    setIsSaving(true);
    const docRef = doc(firestore, `despachos/${despachoId}/documentos`, selectedDoc.id);
    const dataToUpdate = { ...selectedDoc };
    delete dataToUpdate.id;
    dataToUpdate.updatedAt = new Date().toISOString();

    updateDocumentNonBlocking(docRef, dataToUpdate);
    
    toast({
        title: "Actualización en progreso",
        description: "Los cambios en el documento se están guardando.",
    });
    
    setTimeout(() => {
        setIsSaving(false);
        setIsDetailDialogOpen(false);
    }, 1000);
  };

  const handleDeleteDocument = () => {
    if (!selectedDoc || !firestore) return;
    setIsSaving(true);
    const docRef = doc(firestore, `despachos/${despachoId}/documentos`, selectedDoc.id);
    
    // TODO: Delete file from storage as well
    deleteDocumentNonBlocking(docRef);

    toast({
        title: "Eliminación en progreso",
        description: "El documento se está eliminando.",
        variant: "destructive"
    });
    
    setTimeout(() => {
        setIsSaving(false);
        setIsDetailDialogOpen(false);
        setSelectedDoc(null);
    }, 1000);
  }
  
  const handleProcessDocument = async (dataUri: string, fileName: string) => {
    const clientIdForUpload = isStaff ? selectedClienteId : userProfile.uid;

    if (!firestore || !userProfile) {
        toast({ variant: "destructive", title: "Error", description: "Faltan dependencias para la carga." });
        return;
    };
    if (isStaff && !clientIdForUpload) {
        toast({ variant: "destructive", title: "Cliente no seleccionado", description: "Por favor, selecciona un cliente." });
        return;
    }

    setIsProcessing(true);

    try {
      setProcessingStatus("Clasificando documento...");
      const { category } = await summarizeAndClassifyDocument({ documentDataUri: dataUri });
      
      setProcessingStatus("Extrayendo información...");
      let extractedData: any;
      let docType = category.toLowerCase();

      if (docType === 'invoice' || docType === 'factura') {
          extractedData = await extractInvoiceData({ documentDataUri: dataUri });
          docType = 'factura';
      } else if (docType === 'receipt' || docType === 'recibo') {
          extractedData = await extractReceiptData({ documentDataUri: dataUri });
          docType = 'recibo';
      } else if (docType === 'bank statement' || docType === 'estado_cuenta') {
          extractedData = await extractBankStatementData({ documentDataUri: dataUri });
          docType = 'estado_cuenta';
      } else {
            extractedData = {};
            docType = category.toLowerCase();
      }
      
      setProcessingStatus("Guardando datos...");
      const newDoc = {
          ...extractedData,
          despachoId: despachoId,
          clienteId: clientIdForUpload, 
          tipo: docType,
          origen: 'subido_por_usuario',
          storagePath: `despachos/${despachoId}/clientes/${clientIdForUpload}/${Date.now()}_${fileName}`,
          estatusOCR: 'listo',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
      };

      const collectionRef = collection(firestore, `despachos/${despachoId}/documentos`);
      addDocumentNonBlocking(collectionRef, newDoc);

      toast({ title: '¡Documento Procesado!', description: `Se ha extraído la información del documento tipo ${typeMap[docType] || docType}.` });
    } catch (error: any) {
        console.error("Upload error:", error);
        toast({ variant: "destructive", title: "Error de Carga", description: error.message || "Ocurrió un error inesperado al procesar el archivo." });
    } finally {
        setIsProcessing(false);
        setIsUploadDialogOpen(false);
        setSelectedFile(null);
        setSelectedClienteId('');
        setProcessingStatus('');
    }
  }


  const handleUploadFromFile = async () => {
    if (!selectedFile) return;
    try {
        setIsProcessing(true);
        setProcessingStatus("Leyendo y comprimiendo archivo...");
        const dataUri = await compressImage(selectedFile);
        handleProcessDocument(dataUri, selectedFile.name);
    } catch(error: any) {
        console.error("Error compressing file: ", error);
        toast({
            variant: "destructive",
            title: "Error al procesar archivo",
            description: error.message || "No se pudo leer o comprimir el archivo seleccionado."
        });
        setIsProcessing(false);
        setProcessingStatus('');
    }
  };

  const handleUploadFromCamera = (dataUri: string) => {
    setIsProcessing(true);
    setProcessingStatus("Procesando captura...");
    handleProcessDocument(dataUri, 'camera-capture.jpg');
  };
  
  const getClientNameById = (clientId: string) => {
    if (!isStaff && clientId === userProfile.uid) return userProfile.nombre;
    const client = clients?.find(c => c.id === clientId);
    return client?.razonSocial || clientId;
  };
  
  const handleExport = (format: 'csv' | 'xlsx') => {
    if (!documents) {
        toast({
            variant: "destructive",
            title: "No hay datos",
            description: "No hay documentos para exportar."
        });
        return;
    }

    const filtered = documents.filter(doc => {
        const clientMatch = exportClient === 'all' || doc.clienteId === exportClient;
        const typeMatch = exportDocType === 'all' || doc.tipo === exportDocType;
        const searchMatch = !exportSearch || 
                              (doc.folio && doc.folio.includes(exportSearch)) || 
                              (doc.folioTicket && doc.folioTicket.includes(exportSearch)) ||
                              (doc.descripcionGeneral && doc.descripcionGeneral.toLowerCase().includes(exportSearch.toLowerCase()));
        return clientMatch && typeMatch && searchMatch;
    });

    if (filtered.length === 0) {
        toast({
            variant: "destructive",
            title: "No se encontraron documentos",
            description: "No hay documentos que coincidan con los filtros de exportación."
        });
        return;
    }

    let dataToExport: any[] = [];

    filtered.forEach(doc => {
        const baseData = {
            ID: doc.id,
            Cliente: getClientNameById(doc.clienteId),
            Tipo: typeMap[doc.tipo] || doc.tipo,
            Fecha: formatDate(doc.fechaEmision || doc.fechaCompra || doc.fechaFin),
            Folio: doc.folio || doc.folioTicket || doc.cuentaNumero,
            Subtotal: doc.subtotal,
            IVA: doc.iva,
            Total: doc.total || doc.montoTotal,
            Moneda: doc.moneda,
            FormaPago: doc.formaPago,
            Origen: doc.origen,
            EstatusOCR: doc.estatusOCR,
        };

        if (doc.tipo === 'estado_cuenta' && doc.movimientos) {
            doc.movimientos.forEach((mov: any, index: number) => {
                dataToExport.push({
                    ...baseData,
                    'Mov. ID': `${doc.id}-${index}`,
                    'Mov. Fecha': formatDate(mov.fechaMovimiento),
                    'Mov. Descripción': mov.descripcion,
                    'Mov. Referencia': mov.referencia,
                    'Mov. Monto': mov.monto,
                    'Mov. Saldo Posterior': mov.saldoPosterior,
                });
            });
        } else {
            dataToExport.push(baseData);
        }
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Documentos");
    
    const fileName = `exportacion_documentos_${new Date().toISOString().split('T')[0]}.${format}`;
    XLSX.writeFile(workbook, fileName);

    toast({
        title: "¡Exportación Exitosa!",
        description: `${filtered.length} documentos han sido exportados a ${fileName}.`
    });

    setIsExportDialogOpen(false);
  };

  const renderInvoiceFields = () => (
    <>
      <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
              <Label htmlFor="fechaEmision">Fecha Emisión</Label>
              <Input id="fechaEmision" type="date" value={formatDate(selectedDoc?.fechaEmision)} onChange={(e) => handleSelectedDocChange('fechaEmision', e.target.value)} readOnly={!isStaff} />
          </div>
          <div className="space-y-2">
              <Label htmlFor="folio">Folio Fiscal (UUID)</Label>
              <Input id="folio" value={selectedDoc?.folio || ''} onChange={(e) => handleSelectedDocChange('folio', e.target.value)} readOnly={!isStaff} />
          </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
              <Label htmlFor="emisorRFC">RFC Emisor</Label>
              <Input id="emisorRFC" value={selectedDoc?.emisorRFC || ''} onChange={(e) => handleSelectedDocChange('emisorRFC', e.target.value)} readOnly={!isStaff} />
          </div>
          <div className="space-y-2">
              <Label htmlFor="receptorRFC">RFC Receptor</Label>
              <Input id="receptorRFC" value={selectedDoc?.receptorRFC || ''} onChange={(e) => handleSelectedDocChange('receptorRFC', e.target.value)} readOnly={!isStaff} />
          </div>
      </div>
      <Separator />
      <div className="grid grid-cols-3 gap-4">
          <div className="space-y-2">
              <Label htmlFor="subtotal">Subtotal</Label>
              <Input id="subtotal" type="number" value={selectedDoc?.subtotal || ''} onChange={(e) => handleSelectedDocChange('subtotal', e.target.value)} readOnly={!isStaff}/>
          </div>
          <div className="space-y-2">
              <Label htmlFor="iva">IVA</Label>
              <Input id="iva" type="number" value={selectedDoc?.iva || ''} onChange={(e) => handleSelectedDocChange('iva', e.target.value)} readOnly={!isStaff}/>
          </div>
          <div className="space-y-2">
              <Label htmlFor="total">Total</Label>
              <Input id="total" type="number" value={selectedDoc?.total || ''} onChange={(e) => handleSelectedDocChange('total', e.target.value)} readOnly={!isStaff}/>
          </div>
      </div>
        <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
            <Label htmlFor="moneda">Moneda</Label>
            <Input id="moneda" value={selectedDoc?.moneda || ''} onChange={(e) => handleSelectedDocChange('moneda', e.target.value)} readOnly={!isStaff}/>
        </div>
        <div className="space-y-2">
            <Label htmlFor="periodo">Periodo</Label>
            <Input id="periodo" placeholder="YYYY-MM" value={selectedDoc?.periodo || ''} onChange={(e) => handleSelectedDocChange('periodo', e.target.value)} readOnly={!isStaff}/>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
              <Label htmlFor="formaPago">Forma de Pago</Label>
              <Input id="formaPago" value={selectedDoc?.formaPago || ''} onChange={(e) => handleSelectedDocChange('formaPago', e.target.value)} readOnly={!isStaff}/>
          </div>
          <div className="space-y-2">
              <Label htmlFor="cuentaBancaria">Cuenta Bancaria</Label>
              <Input id="cuentaBancaria" value={selectedDoc?.cuentaBancaria || ''} onChange={(e) => handleSelectedDocChange('cuentaBancaria', e.target.value)} readOnly={!isStaff}/>
          </div>
      </div>
    </>
  );

  const renderReceiptFields = () => (
      <>
          <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                  <Label htmlFor="fechaCompra">Fecha Compra</Label>
                  <Input id="fechaCompra" type="date" value={formatDate(selectedDoc?.fechaCompra)} onChange={(e) => handleSelectedDocChange('fechaCompra', e.target.value)} readOnly={!isStaff} />
              </div>
              <div className="space-y-2">
                  <Label htmlFor="comercioNombre">Comercio</Label>
                  <Input id="comercioNombre" value={selectedDoc?.comercioNombre || ''} onChange={(e) => handleSelectedDocChange('comercioNombre', e.target.value)} readOnly={!isStaff} />
              </div>
          </div>
           <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label htmlFor="folioTicket">Folio del Ticket</Label>
                    <Input id="folioTicket" value={selectedDoc?.folioTicket || ''} onChange={(e) => handleSelectedDocChange('folioTicket', e.target.value)} readOnly={!isStaff} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="formaPago">Forma de Pago</Label>
                    <Input id="formaPago" value={selectedDoc?.formaPago || ''} onChange={(e) => handleSelectedDocChange('formaPago', e.target.value)} readOnly={!isStaff} />
                </div>
           </div>
          <Separator />
          <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                  <Label htmlFor="subtotal">Subtotal</Label>
                  <Input id="subtotal" type="number" value={selectedDoc?.subtotal || ''} onChange={(e) => handleSelectedDocChange('subtotal', e.target.value)} readOnly={!isStaff} />
              </div>
              <div className="space-y-2">
                  <Label htmlFor="iva">IVA</Label>
                  <Input id="iva" type="number" value={selectedDoc?.iva || ''} onChange={(e) => handleSelectedDocChange('iva', e.target.value)} readOnly={!isStaff} />
              </div>
              <div className="space-y-2">
                  <Label htmlFor="montoTotal">Monto Total</Label>
                  <Input id="montoTotal" type="number" value={selectedDoc?.montoTotal || ''} onChange={(e) => handleSelectedDocChange('montoTotal', e.target.value)} readOnly={!isStaff} />
              </div>
          </div>
          <div className="space-y-2">
              <Label htmlFor="descripcionGeneral">Descripción General</Label>
              <Input id="descripcionGeneral" value={selectedDoc?.descripcionGeneral || ''} onChange={(e) => handleSelectedDocChange('descripcionGeneral', e.target.value)} readOnly={!isStaff} />
          </div>
          {/* TODO: Add display for line items */}
      </>
  );

  const renderBankStatementFields = () => (
    <>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Banco</Label>
          <Input value={selectedDoc?.banco || ''} readOnly className="bg-muted"/>
        </div>
        <div className="space-y-2">
          <Label>Titular</Label>
          <Input value={selectedDoc?.cuentaTitular || ''} readOnly className="bg-muted"/>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Número de Cuenta</Label>
          <Input value={selectedDoc?.cuentaNumero || ''} readOnly className="bg-muted"/>
        </div>
        <div className="space-y-2">
          <Label>CLABE</Label>
          <Input value={selectedDoc?.cuentaClabe || ''} readOnly className="bg-muted"/>
        </div>
      </div>
      <Separator />
       <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Periodo</Label>
          <Input value={`${formatDate(selectedDoc?.fechaInicio)} al ${formatDate(selectedDoc?.fechaFin)}`} readOnly className="bg-muted"/>
        </div>
        <div className="space-y-2">
          <Label>Moneda</Label>
          <Input value={selectedDoc?.moneda || ''} readOnly className="bg-muted"/>
        </div>
      </div>
       <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Saldo Inicial</Label>
          <Input value={formatCurrency(selectedDoc?.saldoInicial)} readOnly className="bg-muted"/>
        </div>
        <div className="space-y-2">
          <Label>Saldo Final</Label>
          <Input value={formatCurrency(selectedDoc?.saldoFinal)} readOnly className="bg-muted font-bold text-right"/>
        </div>
      </div>
      <Separator />
      <h4 className="font-semibold text-lg">Movimientos</h4>
      <ScrollArea className="h-[300px] border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead>Referencia</TableHead>
              <TableHead className="text-right">Monto</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {selectedDoc?.movimientos?.map((mov: any, index: number) => (
              <TableRow key={index}>
                <TableCell>{formatDate(mov.fechaMovimiento)}</TableCell>
                <TableCell>{mov.descripcion}</TableCell>
                <TableCell className="font-mono text-xs">{mov.referencia}</TableCell>
                <TableCell className={`text-right font-medium ${mov.monto < 0 ? 'text-destructive' : 'text-green-600'}`}>
                  {formatCurrency(mov.monto)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>
    </>
  );

  const renderGenericFields = () => {
    switch (selectedDoc?.tipo) {
      case 'factura':
        return renderInvoiceFields();
      case 'recibo':
        return renderReceiptFields();
      case 'estado_cuenta':
        return renderBankStatementFields();
      default:
        return <p>Este tipo de documento ('{selectedDoc?.tipo}') no tiene un formulario de detalles específico.</p>;
    }
  }

  const filteredDocuments = useMemo(() => {
    if (!documents) return { all: [], invoices: [], receipts: [], statements: [] };
    return {
        all: documents,
        invoices: documents.filter(doc => doc.tipo === 'factura'),
        receipts: documents.filter(doc => doc.tipo === 'recibo'),
        statements: documents.filter(doc => doc.tipo === 'estado_cuenta')
    };
  }, [documents]);

  return (
    <>
      <PageHeader title="Documentos">
        <div className="flex items-center gap-2">
          {isStaff && 
          <Dialog open={isExportDialogOpen} onOpenChange={setIsExportDialogOpen}>
            <DialogTrigger asChild>
                <Button variant="outline">
                    <Download className="mr-2 h-4 w-4" />
                    Exportar
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Exportar Documentos</DialogTitle>
                    <DialogDescription>
                        Selecciona los filtros para exportar los documentos deseados.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                     <div className="space-y-2">
                        <Label htmlFor="export-client">Cliente</Label>
                        <Select value={exportClient} onValueChange={setExportClient}>
                            <SelectTrigger id="export-client">
                                <SelectValue placeholder="Todos los clientes" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Todos los clientes</SelectItem>
                                {clients?.map(client => (
                                    <SelectItem key={client.id} value={client.id}>{client.razonSocial}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="export-doctype">Tipo de Documento</Label>
                        <Select value={exportDocType} onValueChange={setExportDocType}>
                            <SelectTrigger id="export-doctype">
                                <SelectValue placeholder="Todos los tipos" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Todos los tipos</SelectItem>
                                <SelectItem value="factura">Facturas</SelectItem>
                                <SelectItem value="recibo">Recibos</SelectItem>
                                <SelectItem value="estado_cuenta">Estados de Cuenta</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="export-search">Buscar por folio o descripción</Label>
                        <Input id="export-search" placeholder="Escribe para buscar..." value={exportSearch} onChange={(e) => setExportSearch(e.target.value)}/>
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="secondary" onClick={() => handleExport('csv')}>
                        <FileDown className="mr-2 h-4 w-4" />
                        Exportar a CSV
                    </Button>
                    <Button onClick={() => handleExport('xlsx')}>
                        <FileDown className="mr-2 h-4 w-4" />
                        Exportar a Excel
                    </Button>
                </DialogFooter>
            </DialogContent>
           </Dialog>
          }
          <Button onClick={() => setIsUploadDialogOpen(true)}>
            <PlusCircle className="mr-2 h-4 w-4" />
            Cargar Documento
          </Button>
        </div>
      </PageHeader>

      <Tabs defaultValue="all">
          <Card>
            <CardHeader>
                <CardTitle>Bandeja de Documentos</CardTitle>
                <CardDescription>
                {isStaff ? 'Filtra y gestiona todos los documentos contables.' : 'Aquí puedes ver todos tus documentos cargados.'}
                </CardDescription>
                <TabsList className='mt-4'>
                    <TabsTrigger value="all">Todos</TabsTrigger>
                    <TabsTrigger value="invoices">Facturas</TabsTrigger>
                    <TabsTrigger value="receipts">Recibos</TabsTrigger>
                    <TabsTrigger value="statements">Estados de Cuenta</TabsTrigger>
                </TabsList>
            </CardHeader>
            <CardContent>
                <TabsContent value="all">
                    <DocumentsTable 
                        documents={filteredDocuments.all} 
                        isLoading={isLoading} 
                        isStaff={isStaff} 
                        onRowClick={handleRowClick} 
                        getClientNameById={getClientNameById} 
                    />
                </TabsContent>
                <TabsContent value="invoices">
                    <DocumentsTable 
                        documents={filteredDocuments.invoices} 
                        isLoading={isLoading} 
                        isStaff={isStaff} 
                        onRowClick={handleRowClick} 
                        getClientNameById={getClientNameById} 
                    />
                </TabsContent>
                <TabsContent value="receipts">
                     <DocumentsTable 
                        documents={filteredDocuments.receipts} 
                        isLoading={isLoading} 
                        isStaff={isStaff} 
                        onRowClick={handleRowClick} 
                        getClientNameById={getClientNameById} 
                    />
                </TabsContent>
                <TabsContent value="statements">
                     <DocumentsTable 
                        documents={filteredDocuments.statements} 
                        isLoading={isLoading} 
                        isStaff={isStaff} 
                        onRowClick={handleRowClick} 
                        getClientNameById={getClientNameById} 
                    />
                </TabsContent>
            </CardContent>
        </Card>
      </Tabs>
      
      <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Cargar Nuevo Documento</DialogTitle>
                <DialogDescription>
                    {isStaff ? "Selecciona un cliente y un método de carga." : "Selecciona un método de carga para que Gemini analice tu documento."}
                </DialogDescription>
            </DialogHeader>

            {isStaff && <div className="space-y-2 py-4">
                <Label htmlFor="cliente-selector">Cliente</Label>
                    <Select onValueChange={setSelectedClienteId}>
                    <SelectTrigger id='cliente-selector'>
                        <SelectValue placeholder="Selecciona un cliente" />
                    </SelectTrigger>
                    <SelectContent>
                        {isLoadingClients ? <SelectItem value="loading" disabled>Cargando...</SelectItem> :
                            clients?.map(client => (
                            <SelectItem key={client.id} value={client.id}>{client.razonSocial}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>}
            
            <Tabs defaultValue="file" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="file">Subir Archivo</TabsTrigger>
                    <TabsTrigger value="camera">Usar Cámara</TabsTrigger>
                </TabsList>
                <TabsContent value="file">
                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="invoice-file">Archivo</Label>
                            <Input id="invoice-file" type="file" onChange={handleFileChange} accept="image/*,.pdf" />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsUploadDialogOpen(false)} disabled={isProcessing}>Cancelar</Button>
                        <Button onClick={handleUploadFromFile} disabled={!selectedFile || (isStaff && !selectedClienteId) || isProcessing}>
                            {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {isProcessing ? processingStatus : "Cargar y Analizar"}
                        </Button>
                    </DialogFooter>
                </TabsContent>
                <TabsContent value="camera">
                     <div className="py-4">
                        <CameraCapture 
                            isOpen={isUploadDialogOpen}
                            onCapture={handleUploadFromCamera} 
                            isProcessing={isProcessing}
                        />
                     </div>
                </TabsContent>
            </Tabs>

        </DialogContent>
      </Dialog>

      <Dialog open={isDetailDialogOpen} onOpenChange={setIsDetailDialogOpen}>
        <DialogContent className="sm:max-w-4xl w-full">
            {selectedDoc ? (
                <>
                    <DialogHeader>
                        <DialogTitle>Detalles del Documento</DialogTitle>
                        <DialogDescription>
                            Edita la información extraída por el modelo. Folio: {selectedDoc.folio || selectedDoc.folioTicket || selectedDoc.cuentaNumero || 'N/A'}
                        </DialogDescription>
                    </DialogHeader>
                    
                    <div className="max-h-[70vh] overflow-y-auto p-1">
                        <div className="flex flex-col gap-4">
                            <Accordion type="single" collapsible>
                                <AccordionItem value="item-1">
                                    <AccordionTrigger>Ver Documento Original</AccordionTrigger>
                                    <AccordionContent>
                                        <div className="bg-muted/50 rounded-lg overflow-hidden h-[65vh]">
                                            <p className='text-center text-muted-foreground p-4'>La vista previa del documento original ha sido deshabilitada temporalmente.</p>
                                        </div>
                                    </AccordionContent>
                                </AccordionItem>
                            </Accordion>

                             <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="confidenceScore" className="text-right">Certeza (AI)</Label>
                                <Input id="confidenceScore" value={(selectedDoc.confidenceScore || 0) * 100 + '%'} readOnly className="col-span-3 bg-muted" />
                            </div>
                            <Separator />
                             <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="tipo">Tipo</Label>
                                    <Select value={selectedDoc.tipo} onValueChange={(v) => handleSelectedDocChange('tipo', v)} disabled={!isStaff}>
                                        <SelectTrigger id="tipo"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="factura">Factura</SelectItem>
                                            <SelectItem value="recibo">Recibo</SelectItem>
                                            <SelectItem value="estado_cuenta">Estado de Cuenta</SelectItem>
                                            <SelectItem value="otro">Otro</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="estatusOCR">Estado OCR</Label>
                                     <Select value={selectedDoc.estatusOCR} onValueChange={(v) => handleSelectedDocChange('estatusOCR', v)} disabled={!isStaff}>
                                        <SelectTrigger id="estatusOCR"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="listo">Listo</SelectItem>
                                            <SelectItem value="procesando">Procesando</SelectItem>
                                            <SelectItem value="pendiente">Pendiente</SelectItem>
                                            <SelectItem value="error">Error</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            
                            {renderGenericFields()}

                             <Separator />
                             <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Cliente</Label>
                                    <Select value={selectedDoc.clienteId} onValueChange={(v) => handleSelectedDocChange('clienteId', v)} disabled={!isStaff}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            {isLoadingClients ? <SelectItem value="loading" disabled>Cargando...</SelectItem> :
                                             clients?.map(client => (
                                                <SelectItem key={client.id} value={client.id}>{client.razonSocial}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                 <div className="space-y-2">
                                    <Label>Origen</Label>
                                    <Input value={selectedDoc.origen || ''} readOnly className="bg-muted" />
                                </div>
                            </div>
                             <div className="space-y-2">
                                <Label>Storage Path</Label>
                                <Input value={selectedDoc.storagePath || ''} readOnly className="bg-muted text-xs" />
                            </div>
                        </div>
                    </div>

                    {isStaff && <DialogFooter className='pt-4'>
                        <Button variant="destructive" onClick={handleDeleteDocument} disabled={isSaving}>
                           {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />} 
                           Eliminar
                        </Button>
                        <div className="flex-grow"></div>
                        <DialogClose asChild>
                            <Button variant="outline">Cancelar</Button>
                        </DialogClose>
                        <Button onClick={handleUpdateDocument} disabled={isSaving}>
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            Guardar Cambios
                        </Button>
                    </DialogFooter>}
                </>
            ) : (
                <div className="flex items-center justify-center h-full">
                    <p>Selecciona un documento para ver sus detalles.</p>
                </div>
            )}
        </DialogContent>
      </Dialog>
    </>
  );
}


export default function DocumentosPage() {
    return (
        <UserProfileFetcher>
            {(userProfile) => <DocumentosContent userProfile={userProfile} />}
        </UserProfileFetcher>
    );
}
