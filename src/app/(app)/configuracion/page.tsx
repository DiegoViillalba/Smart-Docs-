'use client';

import PageHeader from '@/components/page-header';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFirebase, useMemoFirebase } from '@/firebase';
import { UserProfileFetcher, UserProfile } from '@/components/dashboard/user-profile-fetcher';
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { Loader2, PlusCircle, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useToast } from '@/hooks/use-toast';

interface DespachoData {
  nombre: string;
  rfc: string;
}

interface ConfiguracionData {
    cuentasContables: string[];
}

function ConfiguracionContent({ userProfile }: { userProfile: UserProfile }) {
  const { firestore } = useFirebase();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [despachoData, setDespachoData] = useState<DespachoData>({ nombre: '', rfc: '' });
  const [configData, setConfigData] = useState<ConfiguracionData>({ cuentasContables: [] });
  const [newAccount, setNewAccount] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const despachoId = userProfile.despachoId;
  const isStaff = userProfile.rol !== 'cliente';

  const despachoRef = useMemoFirebase(() => doc(firestore, 'despachos', despachoId), [firestore, despachoId]);
  const configRef = useMemoFirebase(() => doc(firestore, `despachos/${despachoId}/configuracionDespacho`, 'main'), [firestore, despachoId]);


  useEffect(() => {
    if (!isStaff) {
        setIsLoading(false);
        return;
    }
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const despachoSnap = await getDoc(despachoRef);
        if (despachoSnap.exists()) {
          setDespachoData(despachoSnap.data() as DespachoData);
        }

        const configSnap = await getDoc(configRef);
        if (configSnap.exists()) {
          setConfigData(configSnap.data() as ConfiguracionData);
        }

      } catch (error) {
        console.error("Error fetching configuration data:", error);
        toast({
            variant: "destructive",
            title: "Error al cargar los datos",
            description: "No se pudo obtener la configuración del despacho.",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [despachoRef, configRef, toast, isStaff]);
  
  const handleDespachoUpdate = () => {
    setIsSaving(true);
    updateDoc(despachoRef, {
        nombre: despachoData.nombre,
        rfc: despachoData.rfc,
    }).then(() => {
        toast({ title: "¡Éxito!", description: "La información del despacho se ha actualizado." });
    }).catch(error => {
        console.error("Error updating despacho:", error);
        toast({ variant: "destructive", title: "Error", description: "No se pudo actualizar la información."});
    }).finally(() => {
        setIsSaving(false);
    });
  };

  const handleAddAccount = () => {
    if (!newAccount.trim()) return;
    setIsSaving(true);
    updateDoc(configRef, {
        cuentasContables: arrayUnion(newAccount.trim())
    }).then(() => {
        setConfigData(prev => ({...prev, cuentasContables: [...prev.cuentasContables, newAccount.trim()]}));
        setNewAccount('');
        toast({ title: "Cuenta Agregada", description: `"${newAccount.trim()}" se añadió al catálogo.`});
    }).catch(error => {
        console.error("Error adding account:", error);
        toast({ variant: "destructive", title: "Error", description: "No se pudo agregar la cuenta."});
    }).finally(() => {
        setIsSaving(false);
    });
  };

  const handleRemoveAccount = (accountName: string) => {
    setIsSaving(true);
    updateDoc(configRef, {
        cuentasContables: arrayRemove(accountName)
    }).then(() => {
        setConfigData(prev => ({...prev, cuentasContables: prev.cuentasContables.filter(c => c !== accountName)}));
        toast({ title: "Cuenta Eliminada", description: `"${accountName}" se eliminó del catálogo.`});
    }).catch(error => {
        console.error("Error removing account:", error);
        toast({ variant: "destructive", title: "Error", description: "No se pudo eliminar la cuenta."});
    }).finally(() => {
        setIsSaving(false);
    });
  }


  if (isLoading) {
    return (
        <div className="flex items-center justify-center h-full">
            <Loader2 className="h-8 w-8 animate-spin" />
        </div>
    );
  }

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
      <PageHeader title="Configuración del Despacho" />
      <Tabs defaultValue="general">
        <TabsList className="grid w-full grid-cols-2 sm:w-[400px]">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="cuentas">Cuentas Contables</TabsTrigger>
        </TabsList>
        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>Información del Despacho</CardTitle>
              <CardDescription>
                Actualiza los datos de tu firma contable.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="despachoNombre">Nombre del Despacho</Label>
                <Input id="despachoNombre" value={despachoData.nombre} onChange={(e) => setDespachoData({...despachoData, nombre: e.target.value })} disabled={isSaving}/>
              </div>
              <div className="space-y-2">
                <Label htmlFor="despachoRfc">RFC</Label>
                <Input id="despachoRfc" value={despachoData.rfc} onChange={(e) => setDespachoData({...despachoData, rfc: e.target.value })} disabled={isSaving} />
              </div>
              <Button onClick={handleDespachoUpdate} disabled={isSaving}>
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Guardar Cambios
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="cuentas">
          <Card>
            <CardHeader>
              <CardTitle>Catálogo de Cuentas</CardTitle>
              <CardDescription>
                Administra las cuentas contables para clasificar las líneas de
                documentos.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2 mb-4">
                <Input 
                    placeholder="Nueva cuenta contable..." 
                    className="max-w-xs"
                    value={newAccount}
                    onChange={(e) => setNewAccount(e.target.value)}
                    disabled={isSaving}
                />
                <Button variant="outline" size="icon" onClick={handleAddAccount} disabled={isSaving}>
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlusCircle className="h-4 w-4" />}
                </Button>
              </div>
              <Separator />
              <ul className="divide-y divide-border">
                {configData.cuentasContables.length > 0 ? configData.cuentasContables.map((cuenta) => (
                  <li
                    key={cuenta}
                    className="flex items-center justify-between py-3 px-1"
                  >
                    <span className="font-medium">{cuenta}</span>
                    <Button variant="ghost" size="icon" onClick={() => handleRemoveAccount(cuenta)} disabled={isSaving}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </li>
                )) : (
                    <li className='text-center text-muted-foreground py-4'>No hay cuentas contables.</li>
                )}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}

export default function ConfiguracionPage() {
    return (
        <UserProfileFetcher>
            {(userProfile) => <ConfiguracionContent userProfile={userProfile} />}
        </UserProfileFetcher>
    )
}
