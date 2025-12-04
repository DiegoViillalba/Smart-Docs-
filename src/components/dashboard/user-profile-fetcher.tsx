'use client';

import { useUser, useFirebase } from "@/firebase";
import { collection, getDocs, query, where, doc, setDoc, addDoc, getDoc, DocumentData } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Label } from "../ui/label";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

function AssociateDespacho({ user, onAssociation }: { user: any, onAssociation: (id: string) => void }) {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [despachoRfc, setDespachoRfc] = useState('');
    const [despachoNombre, setDespachoNombre] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);

    const handleAssociation = async () => {
        if (!despachoRfc || !despachoNombre) {
            toast({
                variant: 'destructive',
                title: 'Campos requeridos',
                description: 'Por favor, introduce el nombre y RFC del despacho.',
            });
            return;
        }

        setIsProcessing(true);
        try {
            const despachosRef = collection(firestore, 'despachos');
            const q = query(despachosRef, where("rfc", "==", despachoRfc));
            const querySnapshot = await getDocs(q);

            let despachoId: string;
            let userRole: 'owner' | 'contador' = 'contador';

            if (querySnapshot.empty) {
                // Create new despacho
                const newDespachoDoc = {
                    nombre: despachoNombre,
                    rfc: despachoRfc,
                    createdAt: new Date().toISOString(),
                    plan: 'demo',
                };
                const despachoDocRef = await addDoc(despachosRef, newDespachoDoc);
                despachoId = despachoDocRef.id;
                userRole = 'owner';

                const configDocRef = doc(firestore, `despachos/${despachoId}/configuracionDespacho`, 'main');
                await setDoc(configDocRef, {
                    despachoId: despachoId,
                    cuentasContables: ["Ingresos por servicios", "Gastos de oficina", "Impuestos por pagar"],
                });
            } else {
                // Associate with existing
                despachoId = querySnapshot.docs[0].id;
            }

            const userDocRef = doc(firestore, `despachos/${despachoId}/usuarios`, user.uid);
            const newUserDoc = {
                uid: user.uid,
                despachoId: despachoId,
                nombre: user.displayName || user.email,
                email: user.email,
                rol: userRole,
            };

            await setDoc(userDocRef, newUserDoc);
            toast({ title: '¡Asociación Exitosa!', description: `Ahora eres miembro del despacho ${despachoNombre}.` });
            onAssociation(despachoId);

        } catch (error) {
            console.error("Error associating despacho:", error);
            toast({ variant: "destructive", title: "Error", description: "No se pudo completar la asociación." });
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="flex items-center justify-center p-4">
            <Card className="w-full max-w-lg">
                <CardHeader>
                    <CardTitle>Asociar a un Despacho</CardTitle>
                    <CardDescription>
                        No estás asignado a ningún despacho. Busca uno por su RFC para unirte o crea uno nuevo si no existe.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="despachoRfc">RFC del Despacho</Label>
                        <Input id="despachoRfc" placeholder="XAXX010101000" value={despachoRfc} onChange={(e) => setDespachoRfc(e.target.value)} disabled={isProcessing} />
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="despachoNombre">Nombre del Despacho</Label>
                        <Input id="despachoNombre" placeholder="Mi Despacho Contable" value={despachoNombre} onChange={(e) => setDespachoNombre(e.target.value)} disabled={isProcessing} />
                    </div>
                    <Button onClick={handleAssociation} disabled={isProcessing} className="w-full">
                        {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Buscar y Asociar / Crear
                    </Button>
                </CardContent>
            </Card>
        </div>
    )
}

export interface UserProfile extends DocumentData {
    uid: string;
    despachoId: string;
    nombre: string;
    email: string;
    rol: 'owner' | 'contador' | 'asistente' | 'cliente';
}


export function UserProfileFetcher({ children }: { children: (userProfile: UserProfile) => React.ReactNode }) {
    const { user, isUserLoading } = useUser();
    const { firestore } = useFirebase();
    const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (isUserLoading) return;
        if (!user || !firestore) {
            setLoading(false);
            return;
        }

        const findUserDespacho = async () => {
            setLoading(true);
            const despachosRef = collection(firestore, 'despachos');
            const despachosSnapshot = await getDocs(despachosRef);
            let found = false;

            for (const despachoDoc of despachosSnapshot.docs) {
                try {
                    const userDocRef = doc(firestore, `despachos/${despachoDoc.id}/usuarios/${user.uid}`);
                    const userDocSnap = await getDoc(userDocRef);
                    
                    if (userDocSnap.exists()) {
                        const userData = userDocSnap.data() as UserProfile;
                        setUserProfile(userData);
                        found = true;
                        break;
                    }
                } catch(e) {
                    // This can fail due to security rules, which is expected. We just continue.
                }
            }
            if (!found) {
                console.log("User document not found in any despacho.");
            }
            setLoading(false);
        };

        findUserDespacho();

    }, [user, isUserLoading, firestore]);
    
    const handleAssociation = (despachoId: string) => {
        // Refetch profile after association
        const fetchProfile = async () => {
             if (!user || !firestore) return;
             const userDocRef = doc(firestore, `despachos/${despachoId}/usuarios`, user.uid);
             const userDocSnap = await getDoc(userDocRef);
             if (userDocSnap.exists()) {
                 setUserProfile(userDocSnap.data() as UserProfile);
             }
        }
        fetchProfile();
    }

    if (loading || isUserLoading) {
        return <div className="flex h-full w-full items-center justify-center p-4">Cargando perfil de usuario...</div>;
    }

    if (!userProfile && user) {
        return <AssociateDespacho user={user} onAssociation={handleAssociation} />;
    }
    
    if (!userProfile && !user && !isUserLoading) {
         return <div className="flex h-screen w-full items-center justify-center">Inicia sesión para continuar.</div>;
    }

    // Render children only when we have a profile and the user is no longer loading.
    if(userProfile && !isUserLoading){
        return <>{children(userProfile)}</>;
    }
    
    // Fallback while waiting for auth state to resolve post-profile fetch
    return <div className="flex h-full w-full items-center justify-center p-4">Verificando sesión...</div>;
}
