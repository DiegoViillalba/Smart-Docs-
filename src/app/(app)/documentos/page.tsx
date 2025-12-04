'use client';

import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Download, PlusCircle, Loader2, Trash2, Save } from 'lucide-react';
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
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from '@/components/ui/sheet';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useState, ChangeEvent, useEffect } from 'react';
import { useFirebase, useMemoFirebase, useUser } from '@/firebase';
import { useCollection } from '@/firebase/firestore/use-collection';
import { collection, query, doc } from 'firebase/firestore';
import { extractInvoiceData } from '@/ai/flows/extract-invoice-data';
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { UserProfileFetcher } from '@/components/dashboard/user-profile-fetcher';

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


function DocumentosContent({ despachoId }: { despachoId: string }) {
  const { firestore } = useFirebase();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();

  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<Documento | null>(null);
  const [isDetailSheetOpen, setIsDetailSheetOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedClienteId, setSelectedClienteId] = useState<string>('');


  const documentsQuery = useMemoFirebase(() => {
    if (!firestore || !despachoId) return null;
    return query(
      collection(firestore, `despachos/${despachoId}/documentos`),
    );
  }, [firestore, despachoId]);

  const clientsQuery = useMemoFirebase(() => {
    if (!firestore || !despachoId) return null;
    return query(collection(firestore, `despachos/${despachoId}/clientes`));
  }, [firestore, despachoId]);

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
    setIsDetailSheetOpen(true);
  };

  const handleSelectedDocChange = (field: string, value: any) => {
    if (selectedDoc) {
      let processedValue = value;
      const numberFields = ['subtotal', 'iva', 'total', 'confidenceScore'];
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
        setIsDetailSheetOpen(false);
    }, 1000);
  };

  const handleDeleteDocument = () => {
    if (!selectedDoc || !firestore) return;
    setIsSaving(true);
    const docRef = doc(firestore, `despachos/${despachoId}/documentos`, selectedDoc.id);
    deleteDocumentNonBlocking(docRef);

    toast({
        title: "Eliminación en progreso",
        description: "El documento se está eliminando.",
        variant: "destructive"
    });
    
    setTimeout(() => {
        setIsSaving(false);
        setIsDetailSheetOpen(false);
        setSelectedDoc(null);
    }, 1000);
  }

  const handleUpload = async () => {
    if (!selectedFile || !firestore || !user) {
        toast({
            variant: "destructive",
            title: "Error de carga",
            description: "Asegúrate de haber seleccionado un archivo y un cliente.",
        });
        return;
    };
    if (!selectedClienteId) {
        toast({
            variant: "destructive",
            title: "Cliente no seleccionado",
            description: "Por favor, selecciona un cliente para asociar el documento.",
        });
        return;
    }

    setIsProcessing(true);

    try {
      const reader = new FileReader();
      reader.readAsDataURL(selectedFile);
      reader.onload = async () => {
        const dataUri = reader.result as string;
        
        try {
          const extractedData = await extractInvoiceData({ documentDataUri: dataUri });
          
          const newDoc = {
            ...extractedData,
            despachoId: despachoId,
            clienteId: selectedClienteId, 
            tipo: extractedData.folio ? 'factura' : 'otro',
            origen: 'subido_por_usuario',
            storagePath: `uploads/${user.uid}/${selectedFile.name}`, // Placeholder
            estatusOCR: 'listo',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          const collectionRef = collection(firestore, `despachos/${despachoId}/documentos`);
          addDocumentNonBlocking(collectionRef, newDoc);

          toast({
            title: '¡Documento Procesado!',
            description: `Se ha extraído la información de la factura con folio ${extractedData.folio || 'desconocido'}.`,
          });

        } catch (aiError) {
           console.error("AI processing error:", aiError);
           toast({
            variant: "destructive",
            title: "Error de Procesamiento",
            description: "Gemini no pudo procesar el documento. Intenta con otro archivo.",
          });
        } finally {
          setIsProcessing(false);
          setIsUploadDialogOpen(false);
          setSelectedFile(null);
          setSelectedClienteId('');
        }
      };
      reader.onerror = (error) => {
        console.error("FileReader error:", error);
        toast({
          variant: "destructive",
          title: "Error al leer el archivo",
          description: "No se pudo leer el archivo seleccionado.",
        });
        setIsProcessing(false);
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast({
        variant: "destructive",
        title: "Error de Carga",
        description: "Ocurrió un error inesperado al cargar el archivo.",
      });
      setIsProcessing(false);
    }
  };
  
  const getClientNameById = (clientId: string) => {
    const client = clients?.find(c => c.id === clientId);
    return client?.razonSocial || clientId;
  };
  
  const tableIsLoading = isLoading || isUserLoading;

  return (
    <>
      <PageHeader title="Documentos">
        <div className="flex items-center gap-2">
          <Button variant="outline">
            <Download className="mr-2 h-4 w-4" />
            Exportar a Excel
          </Button>
          <Button onClick={() => setIsUploadDialogOpen(true)} disabled={isUserLoading}>
            <PlusCircle className="mr-2 h-4 w-4" />
            Cargar Documento
          </Button>
        </div>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>Bandeja de Documentos</CardTitle>
          <CardDescription>
            Filtra y gestiona todos los documentos contables.
          </CardDescription>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4">
            <Input placeholder="Buscar por folio o cliente..." />
            <Select>
              <SelectTrigger>
                <SelectValue placeholder="Filtrar por cliente" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los clientes</SelectItem>
                {clients?.map(client => (
                    <SelectItem key={client.id} value={client.id}>{client.razonSocial}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select>
              <SelectTrigger>
                <SelectValue placeholder="Filtrar por tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los tipos</SelectItem>
                <SelectItem value="factura">Factura</SelectItem>
                <SelectItem value="recibo">Recibo</SelectItem>
                <SelectItem value="estado_cuenta">Estado de Cuenta</SelectItem>
              </SelectContent>
            </Select>
            <Select>
              <SelectTrigger>
                <SelectValue placeholder="Filtrar por estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                <SelectItem value="listo">Listo</SelectItem>
                <SelectItem value="procesando">Procesando</SelectItem>
                <SelectItem value="pendiente">Pendiente</SelectItem>
                <SelectItem value="error">Error</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Folio</TableHead>
                <TableHead className="text-center">Estado</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableIsLoading && (
                 <TableRow>
                    <TableCell colSpan={6} className="text-center">
                        <div className="flex justify-center items-center p-4">
                            <Loader2 className="h-6 w-6 animate-spin" /> <span className="ml-2">Cargando documentos...</span>
                        </div>
                    </TableCell>
                 </TableRow>
              )}
              {!tableIsLoading && documents && documents.map((doc) => {
                const statusInfo = statusMap[doc.estatusOCR] || statusMap.pendiente;
                return (
                  <TableRow
                    key={doc.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => handleRowClick(doc)}
                  >
                    <TableCell>{formatDate(doc.fechaEmision)}</TableCell>
                    <TableCell className="font-medium">{getClientNameById(doc.clienteId)}</TableCell>
                    <TableCell>{typeMap[doc.tipo] || doc.tipo}</TableCell>
                    <TableCell className="font-mono text-xs">{doc.folio}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={statusInfo.variant} className="capitalize">
                        {statusInfo.text}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(doc.total)}
                    </TableCell>
                  </TableRow>
                );
              })}
               {!tableIsLoading && (!documents || documents.length === 0) && (
                 <TableRow>
                    <TableCell colSpan={6} className="text-center">
                        No hay documentos para mostrar. ¡Carga el primero!
                    </TableCell>
                 </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      
      <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Cargar Nuevo Documento</DialogTitle>
                <DialogDescription>
                    Selecciona un cliente y un archivo para que Gemini extraiga la información.
                </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
                <div className="space-y-2">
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
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="invoice-file">Archivo</Label>
                    <Input id="invoice-file" type="file" onChange={handleFileChange} accept="image/*,.pdf" />
                </div>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsUploadDialogOpen(false)} disabled={isProcessing}>Cancelar</Button>
                <Button onClick={handleUpload} disabled={!selectedFile || !selectedClienteId || isProcessing || isUserLoading}>
                    {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isProcessing ? "Procesando..." : "Cargar y Analizar"}
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={isDetailSheetOpen} onOpenChange={setIsDetailSheetOpen}>
        <SheetContent className="sm:max-w-2xl w-full">
            {selectedDoc ? (
                <>
                    <SheetHeader>
                        <SheetTitle>Detalles del Documento</SheetTitle>
                        <SheetDescription>
                            Edita la información extraída por el modelo o clasifica manualmente el documento. Folio: {selectedDoc.folio || 'N/A'}
                        </SheetDescription>
                    </SheetHeader>
                    <ScrollArea className="h-[calc(100%-120px)]">
                        <div className="grid gap-4 py-4 px-1">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label htmlFor="confidenceScore" className="text-right">Certeza (AI)</Label>
                                <Input id="confidenceScore" value={(selectedDoc.confidenceScore || 0) * 100 + '%'} readOnly className="col-span-3 bg-muted" />
                            </div>
                            <Separator />
                             <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="tipo">Tipo</Label>
                                    <Select value={selectedDoc.tipo} onValueChange={(v) => handleSelectedDocChange('tipo', v)}>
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
                                     <Select value={selectedDoc.estatusOCR} onValueChange={(v) => handleSelectedDocChange('estatusOCR', v)}>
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
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="fechaEmision">Fecha Emisión</Label>
                                    <Input id="fechaEmision" type="date" value={formatDate(selectedDoc.fechaEmision)} onChange={(e) => handleSelectedDocChange('fechaEmision', e.target.value)} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="folio">Folio</Label>
                                    <Input id="folio" value={selectedDoc.folio || ''} onChange={(e) => handleSelectedDocChange('folio', e.target.value)} />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="emisorRFC">RFC Emisor</Label>
                                    <Input id="emisorRFC" value={selectedDoc.emisorRFC || ''} onChange={(e) => handleSelectedDocChange('emisorRFC', e.target.value)} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="receptorRFC">RFC Receptor</Label>
                                    <Input id="receptorRFC" value={selectedDoc.receptorRFC || ''} onChange={(e) => handleSelectedDocChange('receptorRFC', e.target.value)} />
                                </div>
                            </div>
                            <Separator />
                            <div className="grid grid-cols-3 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="subtotal">Subtotal</Label>
                                    <Input id="subtotal" type="number" value={selectedDoc.subtotal || ''} onChange={(e) => handleSelectedDocChange('subtotal', e.target.value)} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="iva">IVA</Label>
                                    <Input id="iva" type="number" value={selectedDoc.iva || ''} onChange={(e) => handleSelectedDocChange('iva', e.target.value)} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="total">Total</Label>
                                    <Input id="total" type="number" value={selectedDoc.total || ''} onChange={(e) => handleSelectedDocChange('total', e.target.value)} />
                                </div>
                            </div>
                             <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="moneda">Moneda</Label>
                                    <Input id="moneda" value={selectedDoc.moneda || ''} onChange={(e) => handleSelectedDocChange('moneda', e.target.value)} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="periodo">Periodo</Label>
                                    <Input id="periodo" placeholder="YYYY-MM" value={selectedDoc.periodo || ''} onChange={(e) => handleSelectedDocChange('periodo', e.target.value)} />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="formaPago">Forma de Pago</Label>
                                    <Input id="formaPago" value={selectedDoc.formaPago || ''} onChange={(e) => handleSelectedDocChange('formaPago', e.target.value)} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="cuentaBancaria">Cuenta Bancaria</Label>
                                    <Input id="cuentaBancaria" value={selectedDoc.cuentaBancaria || ''} onChange={(e) => handleSelectedDocChange('cuentaBancaria', e.target.value)} />
                                </div>
                            </div>
                             <Separator />
                             <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Cliente</Label>
                                    <Select value={selectedDoc.clienteId} onValueChange={(v) => handleSelectedDocChange('clienteId', v)}>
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
                    </ScrollArea>
                    <SheetFooter className='pt-4'>
                        <Button variant="destructive" onClick={handleDeleteDocument} disabled={isSaving}>
                           {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />} 
                           Eliminar
                        </Button>
                        <div className="flex-grow"></div>
                        <SheetClose asChild>
                            <Button variant="outline">Cancelar</Button>
                        </SheetClose>
                        <Button onClick={handleUpdateDocument} disabled={isSaving}>
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            Guardar Cambios
                        </Button>
                    </SheetFooter>
                </>
            ) : (
                <div className="flex items-center justify-center h-full">
                    <p>Selecciona un documento para ver sus detalles.</p>
                </div>
            )}
        </SheetContent>
      </Sheet>
    </>
  );
}


export default function DocumentosPage() {
    return (
        <UserProfileFetcher>
            {(despachoId) => <DocumentosContent despachoId={despachoId} />}
        </UserProfileFetcher>
    );
}

    