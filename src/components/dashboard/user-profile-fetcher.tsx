'use client';

import { useUser, useFirebase } from "@/firebase";
import { collection, getDocs, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";

export function UserProfileFetcher({ children }: { children: (despachoId: string) => React.ReactNode }) {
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