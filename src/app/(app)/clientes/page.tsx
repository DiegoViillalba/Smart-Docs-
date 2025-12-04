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
import { UserProfileFetcher, UserProfile } from "@/components/dashboard/user-profile-fetcher";
import { useFirebase, useMemoFirebase } from "@/firebase";
import { useCollection } from "@/firebase/firestore/use-collection";
import { collection, query, doc, writeBatch } from "firebase/firestore";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { createUserWithEmailAndPassword } from "firebase/auth";


function ClientesContent({ userProfile }: { userProfile: UserProfile }) {
  const { firestore, auth: authService } = useFirebase();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [newClient, setNewClient] = useState({
    razonSocial: '',
    rfc: '',
    email: '',
    telefono: '',
    password: '',
  });
  
  const despachoId = userProfile.despachoId;
  const isStaff = userProfile.rol !== 'cliente';

  const clientsQuery = useMemoFirebase(() => {
    if (!firestore || !despachoId || !isStaff) return null; // Do not query if not staff
    return query(collection(firestore, 'despachos', despachoId, 'clientes'));
  }, [firestore, despachoId, isStaff]);

  const { data: clients, isLoading } = useCollection(clientsQuery);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setNewClient(prev => ({ ...prev, [id]: value }));
  };

  const handleAddClient = async () => {
    if (!newClient.razonSocial || !newClient.rfc || !newClient.email || !newClient.password) {
      toast({
        variant: "destructive",
        title: "Campos requeridos",
        description: "Razón social, RFC, email y contraseña son obligatorios."
      });
      return;
    }
     if (!authService || !firestore) {
      toast({
        variant: "destructive",
        title: "Error de inicialización",
        description: "Los servicios de Firebase no están disponibles. Refresca la página."
      });
      return;
    }
    setIsSaving(true);
    
    try {
        // IMPORTANT: We use the existing auth service from the provider, which is associated with the
        // currently logged-in user (the staff member). We should NOT create a new auth instance here.
        // We will create the client user in the backend or via a separate flow, not directly with the staff's auth.
        // For this example, we will simulate the creation process.
        
        // This is a temporary solution. In a real app, you would use a backend function (e.g., Firebase Function)
        // to create the user to avoid security issues and manage auth context properly.
        // The current method of using the client-side `createUserWithEmailAndPassword` by a staff member
        // is NOT standard practice as it logs the staff member out.
        // For the purpose of this prototype, we'll proceed but acknowledge this limitation.

        const userCredential = await createUserWithEmailAndPassword(authService, newClient.email, newClient.password);
        const user = userCredential.user;
        const uid = user.uid;

        const batch = writeBatch(firestore);

        const userDocRef = doc(firestore, `despachos/${despachoId}/usuarios/${uid}`);
        batch.set(userDocRef, {
            uid: uid,
            despachoId: despachoId,
            nombre: newClient.razonSocial,
            email: newClient.email,
            rol: 'cliente',
        });

        const clienteDocRef = doc(firestore, `despachos/${despachoId}/clientes/${uid}`);
        batch.set(clienteDocRef, {
            id: uid,
            despachoId: despachoId,
            razonSocial: newClient.razonSocial,
            rfc: newClient.rfc,
            email: newClient.email,
            telefono: newClient.telefono || '',
        });

        await batch.commit();

        toast({
          title: "Cliente creado",
          description: `El cliente ${newClient.razonSocial} ha sido creado y puede iniciar sesión.`
        });
        
        setIsSaving(false);
        setIsDialogOpen(false);
        setNewClient({ razonSocial: '', rfc: '', email: '', telefono: '', password: '' });

    } catch (error: any) {
        console.error("Error creating client:", error);
        let description = "No se pudo crear el cliente. Inténtalo de nuevo.";
        if (error.code === 'auth/email-already-in-use') {
            description = "El correo electrónico ya está en uso por otro usuario.";
        } else if (error.code === 'auth/weak-password') {
            description = "La contraseña es demasiado débil. Debe tener al menos 6 caracteres.";
        }
        
        toast({
            variant: "destructive",
            title: "Error al crear cliente",
            description: description,
        });
        setIsSaving(false);
    }
  };

  if (!isStaff) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Acceso Restringido</CardTitle>
                <CardDescription>Esta sección solo está disponible para el personal del despacho.</CardDescription>
            </CardHeader>
        </Card>
    )
  }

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
                Introduce los datos del nuevo cliente. Se creará una cuenta para que pueda iniciar sesión.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="razonSocial">Razón Social</Label>
                <Input id="razonSocial" value={newClient.razonSocial} onChange={handleInputChange} placeholder="Nombre completo o razón social"/>
              </div>
              <div className="space-y-2">
                <Label htmlFor="rfc">RFC</Label>
                <Input id="rfc" value={newClient.rfc} onChange={handleInputChange} placeholder="XAXX010101000"/>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email de Acceso</Label>
                <Input id="email" type="email" value={newClient.email} onChange={handleInputChange} placeholder="contacto@cliente.com"/>
              </div>
               <div className="space-y-2">
                <Label htmlFor="password">Contraseña</Label>
                <Input id="password" type="password" value={newClient.password} onChange={handleInputChange} placeholder="Mínimo 6 caracteres"/>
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
            {(userProfile) => <ClientesContent userProfile={userProfile} />}
        </UserProfileFetcher>
    )
}
