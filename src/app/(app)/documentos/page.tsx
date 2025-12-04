'use client';

import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Download, PlusCircle, Loader2 } from 'lucide-react';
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
import { useState, ChangeEvent } from 'react';
import { useFirebase, useMemoFirebase, useUser } from '@/firebase';
import { useCollection } from '@/firebase/firestore/use-collection';
import { collection, query } from 'firebase/firestore';
import { extractInvoiceData } from '@/ai/flows/extract-invoice-data';
import { addDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { UserProfileFetcher } from '@/components/dashboard/user-profile-fetcher';

// Mocks - assuming we have a logged in user and despacho
const FAKE_CLIENTE_ID = 'CLI001'; // Should be dynamic in a real app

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
    return new Date(dateString).toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch (e) {
    return dateString;
  }
};

function DocumentosContent({ despachoId }: { despachoId: string }) {
  const { firestore } = useFirebase();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();

  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const documentsQuery = useMemoFirebase(() => {
    if (!firestore || !despachoId) return null;
    return query(
      collection(firestore, `despachos/${despachoId}/documentos`),
    );
  }, [firestore, despachoId]);

  const { data: documents, isLoading } = useCollection(documentsQuery);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      setSelectedFile(event.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !firestore || !user) {
        toast({
            variant: "destructive",
            title: "Usuario no autenticado",
            description: "Por favor, inicia sesión para cargar documentos.",
        });
        return;
    };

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
            id: '', // Firestore will generate it
            despachoId: despachoId,
            clienteId: FAKE_CLIENTE_ID, 
            tipo: 'factura', // Assuming from context, Gemini could classify this
            origen: 'subido_por_usuario',
            storagePath: `uploads/${selectedFile.name}`, // Placeholder
            estatusOCR: 'listo',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          const collectionRef = collection(firestore, `despachos/${despachoId}/documentos`);
          addDocumentNonBlocking(collectionRef, newDoc);

          toast({
            title: '¡Documento Procesado!',
            description: `Se ha extraído la información de la factura con folio ${extractedData.folio}.`,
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
            Cargar Documentos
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
                <SelectItem value="CLI001">Innovatech SA de CV</SelectItem>
                <SelectItem value="CLI002">Soluciones Futura</SelectItem>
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
                        Cargando documentos...
                    </TableCell>
                 </TableRow>
              )}
              {!tableIsLoading && documents && documents.map((doc) => {
                const statusInfo = statusMap[doc.estatusOCR] || statusMap.pendiente;
                return (
                  <TableRow
                    key={doc.id}
                    className="cursor-pointer hover:bg-muted/50"
                  >
                    <TableCell>{formatDate(doc.fechaEmision)}</TableCell>
                    {/* This should map clienteId to client name */}
                    <TableCell className="font-medium">Cliente {doc.clienteId}</TableCell>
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
                <DialogTitle>Cargar Nueva Factura</DialogTitle>
                <DialogDescription>
                    Selecciona un archivo PDF o de imagen para que Gemini extraiga la información.
                </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
                <Input id="invoice-file" type="file" onChange={handleFileChange} accept="image/*,.pdf" />
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsUploadDialogOpen(false)} disabled={isProcessing}>Cancelar</Button>
                <Button onClick={handleUpload} disabled={!selectedFile || isProcessing || isUserLoading}>
                    {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isProcessing ? "Procesando..." : "Cargar y Analizar"}
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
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