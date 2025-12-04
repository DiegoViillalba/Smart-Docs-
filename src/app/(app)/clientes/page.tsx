'use client';

import PageHeader from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { PlusCircle, Loader2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { UserProfileFetcher } from "@/components/dashboard/user-profile-fetcher";
import { useFirebase, useMemoFirebase } from "@/firebase";
import { useCollection } from "@/firebase/firestore/use-collection";
import { collection, query, addDoc } from "firebase/firestore";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { addDocumentNonBlocking } from "@/firebase/non-blocking-updates";

function ClientesContent({ despachoId }: { despachoId: string }) {
  const { firestore } = useFirebase();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [newClient, setNewClient] = useState({
    razonSocial: '',
    rfc: '',
    email: '',
    telefono: '',
    notas: '',
  });

  const clientsQuery = useMemoFirebase(() => {
    if (!firestore || !despachoId) return null;
    return query(collection(firestore, `despachos/${despachoId}/clientes`));
  }, [firestore, despachoId]);

  const { data: clients, isLoading } = useCollection(clientsQuery);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setNewClient(prev => ({ ...prev, [id]: value }));
  };

  const handleAddClient = async () => {
    if (!newClient.razonSocial || !newClient.rfc) {
      toast({
        variant: "destructive",
        title: "Campos requeridos",
        description: "La razón social y el RFC son obligatorios."
      });
      return;
    }
    setIsSaving(true);
    const clientsCollection = collection(firestore, `despachos/${despachoId}/clientes`);
    
    addDocumentNonBlocking(clientsCollection, {
      ...newClient,
      despachoId: despachoId,
    });

    toast({
      title: "Cliente en proceso de creación",
      description: `El cliente ${newClient.razonSocial} se está agregando.`
    });
    
    setIsSaving(false);
    setIsDialogOpen(false);
    setNewClient({ razonSocial: '', rfc: '', email: '', telefono: '', notas: ''});
  };

  return (
    <>
      <PageHeader title="Clientes">
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <PlusCircle className="mr-2 h-4 w-4" />
              Agregar Cliente
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Agregar Nuevo Cliente</DialogTitle>
              <DialogDescription>
                Introduce los datos del nuevo cliente para tu despacho.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="razonSocial">Razón Social</Label>
                <Input id="razonSocial" value={newClient.razonSocial} onChange={handleInputChange} placeholder="Nombre completo o razón social"/>
              </div>
              <div className="space-y-2">
                <Label htmlFor="rfc">RFC</Label>
                <Input id="rfc" value={newClient.rfc} onChange-={handleInputChange} placeholder="XAXX010101000"/>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={newClient.email} onChange={handleInputChange} placeholder="contacto@cliente.com"/>
              </div>
              <div className="space-y-2">
                <Label htmlFor="telefono">Teléfono</Label>
                <Input id="telefono" value={newClient.telefono} onChange={handleInputChange} placeholder="55 1234 5678"/>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleAddClient} disabled={isSaving}>
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                Guardar Cliente
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageHeader>
      
      <Card>
        <CardHeader>
          <CardTitle>Gestión de Clientes</CardTitle>
          <CardDescription>Busca, visualiza y administra los clientes de tu despacho.</CardDescription>
          <div className="pt-4">
            <Input placeholder="Buscar por Razón Social o RFC..." />
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Razón Social</TableHead>
                <TableHead>RFC</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Teléfono</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center">
                    <div className="flex justify-center items-center p-4">
                        <Loader2 className="h-6 w-6 animate-spin" /> <span className="ml-2">Cargando clientes...</span>
                    </div>
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && clients?.map((client) => (
                <TableRow key={client.id} className="cursor-pointer hover:bg-muted/50">
                  <TableCell className="font-medium">{client.razonSocial}</TableCell>
                  <TableCell className="font-mono text-xs">{client.rfc}</TableCell>
                  <TableCell>{client.email}</TableCell>
                  <TableCell>{client.telefono}</TableCell>
                </TableRow>
              ))}
               {!isLoading && (!clients || clients.length === 0) && (
                 <TableRow>
                    <TableCell colSpan={4} className="text-center">
                        No hay clientes registrados. ¡Agrega el primero!
                    </TableCell>
                 </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}

export default function ClientesPage() {
    return (
        <UserProfileFetcher>
            {(despachoId) => <ClientesContent despachoId={despachoId} />}
        </UserProfileFetcher>
    )
}
    