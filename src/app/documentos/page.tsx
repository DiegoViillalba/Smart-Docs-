import PageHeader from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Download, PlusCircle } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const documents = [
    { id: 'DOC001', client: 'Innovatech SA de CV', type: 'factura', folio: "F-1234", date: "2024-05-15", total: 4500.0, status: 'listo' },
    { id: 'DOC002', client: 'Soluciones Futura', type: 'recibo', folio: "R-567", date: "2024-05-14", total: 1250.5, status: 'procesando' },
    { id: 'DOC003', client: 'Grupo Constructor Alfa', type: 'factura', folio: "F-1235", date: "2024-05-12", total: 8900.0, status: 'listo' },
    { id: 'DOC004', client: 'Innovatech SA de CV', type: 'estado_cuenta', folio: "EC-0424", date: "2024-05-10", total: 150200.0, status: 'pendiente' },
    { id: 'DOC005', client: 'Café El Buen Sabor', type: 'factura', folio: "A-88", date: "2024-05-09", total: 550.0, status: 'error' },
    { id: 'DOC006', client: 'Soluciones Futura', type: 'factura', folio: "B-990", date: "2024-05-05", total: 720.0, status: 'listo' },
];

const statusMap: { [key: string]: { text: string, variant: 'default' | 'secondary' | 'destructive' | 'outline' } } = {
    listo: { text: 'Listo', variant: 'default' },
    procesando: { text: 'Procesando', variant: 'secondary' },
    pendiente: { text: 'Pendiente', variant: 'outline' },
    error: { text: 'Error', variant: 'destructive' },
};

const typeMap: { [key: string]: string } = {
    factura: "Factura",
    recibo: "Recibo",
    estado_cuenta: "Estado de Cuenta"
};

const formatCurrency = (value: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value);

export default function DocumentosPage() {
  return (
    <>
      <PageHeader title="Documentos">
        <div className="flex items-center gap-2">
            <Button variant="outline">
              <Download className="mr-2 h-4 w-4" />
              Exportar a Excel
            </Button>
            <Button>
              <PlusCircle className="mr-2 h-4 w-4" />
              Cargar Documentos
            </Button>
        </div>
      </PageHeader>
      
      <Card>
        <CardHeader>
          <CardTitle>Bandeja de Documentos</CardTitle>
          <CardDescription>Filtra y gestiona todos los documentos contables.</CardDescription>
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
              {documents.map((doc) => {
                  const statusInfo = statusMap[doc.status];
                  return (
                    <TableRow key={doc.id} className="cursor-pointer hover:bg-muted/50">
                        <TableCell>{doc.date}</TableCell>
                        <TableCell className="font-medium">{doc.client}</TableCell>
                        <TableCell>{typeMap[doc.type]}</TableCell>
                        <TableCell className="font-mono text-xs">{doc.folio}</TableCell>
                        <TableCell className="text-center">
                            <Badge variant={statusInfo.variant} className="capitalize">{statusInfo.text}</Badge>
                        </TableCell>
                        <TableCell className="text-right">{formatCurrency(doc.total)}</TableCell>
                    </TableRow>
                  )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
