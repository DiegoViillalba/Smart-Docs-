'use client';

import { Activity, Archive, FileText, Users, Upload } from 'lucide-react';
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
import { useFirebase, useUser, useMemoFirebase } from '@/firebase';
import { useCollection } from '@/firebase/firestore/use-collection';
import { collection, query, limit, where } from 'firebase/firestore';
import { UserProfile } from './user-profile-fetcher';
import { Button } from '../ui/button';
import { useRouter } from 'next/navigation';

const formatCurrency = (value: number | undefined) => {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(value || 0);
};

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


function DashboardStaff({ despachoId }: { despachoId: string }) {
  const { firestore } = useFirebase();

  const documentsQuery = useMemoFirebase(() => {
    if (!firestore || !despachoId) return null;
    return query(
      collection(firestore, `despachos/${despachoId}/documentos`),
      limit(5)
    );
  }, [firestore, despachoId]);

  const clientsQuery = useMemoFirebase(() => {
    if (!firestore || !despachoId) return null;
    return query(collection(firestore, `despachos/${despachoId}/clientes`));
  }, [firestore, despachoId]);

  const { data: recentDocuments, isLoading: isLoadingDocuments } = useCollection(documentsQuery);
  const { data: clients, isLoading: isLoadingClients } = useCollection(clientsQuery);

  const totalFacturado = recentDocuments?.reduce((sum, doc) => sum + (doc.total || 0), 0) || 0;
  const documentosPendientes = recentDocuments?.filter(d => d.estatusOCR === 'pendiente').length || 0;

  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Facturado (Reciente)"
          value={formatCurrency(totalFacturado)}
          description={ isLoadingDocuments ? 'Calculando...' : `${recentDocuments?.length || 0} documentos recientes`}
          icon={<FileText className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title="Clientes Activos"
          value={isLoadingClients ? '...' : `${clients?.length || 0}`}
          description="Total de clientes registrados"
          icon={<Users className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title="Documentos Pendientes"
          value={`${documentosPendientes}`}
          description="Documentos esperando análisis"
          icon={<Archive className="h-4 w-4 text-muted-foreground" />}
        />
        <StatCard
          title="Actividad Reciente"
          value={`+${recentDocuments?.length || 0}`}
          description="Documentos procesados recientemente"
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
                  <TableHead>Cliente ID</TableHead>
                  <TableHead>Folio</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-center">Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingDocuments && <TableRow><TableCell colSpan={4} className="text-center">Cargando...</TableCell></TableRow>}
                {!isLoadingDocuments && recentDocuments && recentDocuments.map((doc) => {
                  const statusInfo = statusMap[doc.estatusOCR] || statusMap.pendiente;
                  return (
                    <TableRow key={doc.id}>
                      <TableCell className="font-medium">{doc.clienteId}</TableCell>
                      <TableCell>{doc.folio || 'N/A'}</TableCell>
                      <TableCell className="text-right">{formatCurrency(doc.total)}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={statusInfo.variant} className="capitalize">
                          {statusInfo.text}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {!isLoadingDocuments && (!recentDocuments || recentDocuments.length === 0) && (
                    <TableRow><TableCell colSpan={4} className="text-center">No hay documentos recientes.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}


function DashboardClient({ userProfile }: { userProfile: UserProfile }) {
    const { firestore } = useFirebase();
    const router = useRouter();

    const clientDocumentsQuery = useMemoFirebase(() => {
        if (!firestore || !userProfile) return null;
        return query(
            collection(firestore, `despachos/${userProfile.despachoId}/documentos`),
            where("clienteId", "==", userProfile.uid),
            limit(10)
        );
    }, [firestore, userProfile]);

    const { data: documents, isLoading } = useCollection(clientDocumentsQuery);

    return (
        <>
            <PageHeader title={`Bienvenido, ${userProfile.nombre}`} />
            <Card>
                <CardHeader>
                    <CardTitle>Portal de Cliente</CardTitle>
                    <CardDescription>Desde aquí puedes cargar y ver tus documentos fiscales.</CardDescription>
                </CardHeader>
                <CardContent className='space-y-6'>
                    <div className="p-6 border rounded-lg bg-card-foreground/5 flex flex-col items-center text-center">
                        <Upload className='h-12 w-12 text-primary mb-4'/>
                        <h3 className='text-lg font-semibold'>Carga tus documentos fácilmente</h3>
                        <p className='text-muted-foreground text-sm max-w-md'>
                            Sube tus facturas, recibos o estados de cuenta. Nuestro sistema inteligente extraerá la información por ti.
                        </p>
                        <Button className='mt-4' onClick={() => router.push('/documentos')}>
                            Ir a Documentos
                        </Button>
                    </div>

                    <div>
                        <h4 className='text-lg font-semibold mb-2'>Tus Documentos Recientes</h4>
                         <Table>
                            <TableHeader>
                                <TableRow>
                                <TableHead>Fecha</TableHead>
                                <TableHead>Folio</TableHead>
                                <TableHead className="text-right">Total</TableHead>
                                <TableHead className="text-center">Estado</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading && <TableRow><TableCell colSpan={4} className="text-center">Cargando tus documentos...</TableCell></TableRow>}
                                {!isLoading && documents && documents.map((doc) => {
                                const statusInfo = statusMap[doc.estatusOCR] || statusMap.pendiente;
                                return (
                                    <TableRow key={doc.id}>
                                    <TableCell>{doc.fechaEmision ? new Date(doc.fechaEmision).toLocaleDateString() : 'N/A'}</TableCell>
                                    <TableCell>{doc.folio || 'N/A'}</TableCell>
                                    <TableCell className="text-right">{formatCurrency(doc.total)}</TableCell>
                                    <TableCell className="text-center">
                                        <Badge variant={statusInfo.variant} className="capitalize">
                                        {statusInfo.text}
                                        </Badge>
                                    </TableCell>
                                    </TableRow>
                                );
                                })}
                                {!isLoading && (!documents || documents.length === 0) && (
                                    <TableRow><TableCell colSpan={4} className="text-center">Aún no has subido documentos.</TableCell></TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </>
    );
}

export default function Dashboard({ userProfile }: { userProfile: UserProfile }) {
    if (userProfile.rol === 'cliente') {
        return <DashboardClient userProfile={userProfile} />;
    }

    return <DashboardStaff despachoId={userProfile.despachoId} />;
}
