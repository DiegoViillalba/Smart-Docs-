import {
  Activity,
  Archive,
  FileText,
  Users,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import PageHeader from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import StatCard from '@/components/dashboard/stat-card';

export default function Dashboard() {
  const recentDocuments = [
    { id: 'DOC001', client: 'Innovatech SA de CV', total: 4500.0, status: 'listo' },
    { id: 'DOC002', client: 'Soluciones Futura', total: 1250.5, status: 'procesando' },
    { id: 'DOC003', client: 'Grupo Constructor Alfa', total: 8900.0, status: 'listo' },
    { id: 'DOC004', client: 'Innovatech SA de CV', total: 340.0, status: 'pendiente' },
    { id: 'DOC005', client: 'Café El Buen Sabor', total: 550.0, status: 'error' },
  ];

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
    }).format(value);
  };

  const statusMap: { [key: string]: { text: string, variant: 'default' | 'secondary' | 'destructive' | 'outline' } } = {
    listo: { text: 'Listo', variant: 'default' },
    procesando: { text: 'Procesando', variant: 'secondary' },
    pendiente: { text: 'Pendiente', variant: 'outline' },
    error: { text: 'Error', variant: 'destructive' },
  };

  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Total Facturado (Mes)" 
          value={formatCurrency(125430.50)}
          description="+20.1% desde el mes pasado"
          icon={<FileText className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard 
          title="Clientes Activos" 
          value="42"
          description="+5 desde el mes pasado"
          icon={<Users className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard 
          title="Documentos Pendientes" 
          value="18"
          description="8 facturas, 10 estados de cuenta"
          icon={<Archive className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard 
          title="Actividad Reciente" 
          value="+250"
          description="Documentos procesados este mes"
          icon={<Activity className="h-4 w-4 text-muted-foreground" />}
        />
      </div>
      <div className="mt-8">
        <Card>
          <CardHeader>
            <CardTitle>Documentos Recientes</CardTitle>
            <CardDescription>
              Un vistazo a los últimos documentos cargados y su estado.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Folio</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-center">Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentDocuments.map((doc) => {
                  const statusInfo = statusMap[doc.status];
                  return (
                    <TableRow key={doc.id}>
                      <TableCell className="font-medium">{doc.client}</TableCell>
                      <TableCell>{doc.id}</TableCell>
                      <TableCell className="text-right">{formatCurrency(doc.total)}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={statusInfo.variant} className="capitalize">{statusInfo.text}</Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
