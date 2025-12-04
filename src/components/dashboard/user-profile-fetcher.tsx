'use client';

import { useUser, useFirebase } from "@/firebase";
import { collection, getDocs, query, where, doc, setDoc, addDoc, getDoc, DocumentData } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";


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
    const { toast } = useToast();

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
                 toast({
                    variant: 'destructive',
                    title: 'No estás asociado a un despacho',
                    description: 'Tu cuenta de usuario no está vinculada a ningún despacho. Por favor, regístrate de nuevo o contacta a soporte.',
                });
            }
            setLoading(false);
        };

        findUserDespacho();

    }, [user, isUserLoading, firestore, toast]);
    
    if (loading || isUserLoading) {
        return <div className="flex h-full w-full items-center justify-center p-4">
            <Loader2 className="h-6 w-6 animate-spin mr-2" />
            Cargando perfil de usuario...
            </div>;
    }

    if (!user && !isUserLoading) {
         return (
            <div className="flex h-screen w-full items-center justify-center p-4">
                <Card className="max-w-md">
                    <CardHeader>
                        <CardTitle>Sesión requerida</CardTitle>
                        <CardDescription>Debes iniciar sesión para continuar.</CardDescription>
                    </CardHeader>
                </Card>
            </div>
        );
    }

    if(userProfile && !isUserLoading){
        return <>{children(userProfile)}</>;
    }
    
    // Fallback while waiting for auth state to resolve post-profile fetch
    return (
        <div className="flex h-full w-full items-center justify-center p-4">
            <Loader2 className="h-6 w-6 animate-spin mr-2" />
            Verificando sesión...
        </div>
    );
}
