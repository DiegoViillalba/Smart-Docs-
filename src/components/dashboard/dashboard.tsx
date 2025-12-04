'use client';

import { Activity, Archive, FileText, Users } from 'lucide-react';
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
import { collection, query, where, limit, getDocs, Query } from 'firebase/firestore';
import { useEffect, useState } from 'react';

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(value);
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

function UserProfileFetcher({ children }: { children: (despachoId: string) => React.ReactNode }) {
    const { user, isUserLoading } = useUser();
    const { firestore } = useFirebase();
    const [despachoId, setDespachoId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (isUserLoading) return;
        if (!user || !firestore) {
            setLoading(false);
            return;
        }

        const findUserDespacho = async () => {
            setLoading(true);
            // We need to query across all 'usuarios' subcollections in all 'despachos'
            // This is inefficient but necessary without duplicating user data or using custom claims
            const despachosRef = collection(firestore, 'despachos');
            const despachosSnapshot = await getDocs(despachosRef);

            for (const despachoDoc of despachosSnapshot.docs) {
                const usuariosRef = collection(firestore, `despachos/${despachoDoc.id}/usuarios`);
                const userQuery = query(usuariosRef, where('uid', '==', user.uid));
                const userSnapshot = await getDocs(userQuery);

                if (!userSnapshot.empty) {
                    const userData = userSnapshot.docs[0].data();
                    setDespachoId(userData.despachoId);
                    break; // Found the user, stop searching
                }
            }
            setLoading(false);
        };

        findUserDespacho();

    }, [user, isUserLoading, firestore]);

    if (loading || isUserLoading) {
        return <p>Cargando perfil de usuario...</p>;
    }

    if (!despachoId) {
        return <p>No se pudo determinar el despacho del usuario. Asegúrate de que el usuario esté asignado a un despacho.</p>;
    }

    return <>{children(despachoId)}</>;
}


function DashboardContent({ despachoId }: { despachoId: string }) {
  const { firestore } = useFirebase();

  const documentsQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(
      collection(firestore, `despachos/${despachoId}/documentos`),
      limit(5)
    );
  }, [firestore, despachoId]);

  const clientsQuery = useMemoFirebase(() => {
    if (!firestore) return null;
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
                      <TableCell className="text-right">{formatCurrency(doc.total || 0)}</TableCell>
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

export default function Dashboard() {
    return (
        <UserProfileFetcher>
            {(despachoId) => <DashboardContent despachoId={despachoId} />}
        </UserProfileFetcher>
    );
}
