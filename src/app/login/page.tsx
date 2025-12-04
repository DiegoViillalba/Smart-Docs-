'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Icons } from '@/components/icons';
import { useAuth, useUser } from '@/firebase';
import { initiateAnonymousSignIn } from '@/firebase/non-blocking-login';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function LoginPage() {
    const auth = useAuth();
    const { user, isUserLoading } = useUser();
    const router = useRouter();

    useEffect(() => {
        if (!isUserLoading && user) {
            router.push('/');
        }
    }, [user, isUserLoading, router]);

    const handleAnonymousLogin = () => {
        initiateAnonymousSignIn(auth);
    };

    if (isUserLoading || user) {
        return <div>Cargando...</div>;
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-background">
            <Card className="w-full max-w-sm">
                <CardHeader className="text-center">
                    <Icons.logo className="mx-auto h-12 w-12 text-primary" />
                    <CardTitle className="mt-4 text-2xl">Bienvenido a Smart Docs MX</CardTitle>
                    <CardDescription>Inicia sesión para continuar</CardDescription>
                </CardHeader>
                <CardContent>
                    <Button className="w-full" onClick={handleAnonymousLogin}>
                        Ingresar como invitado
                    </Button>
                </CardContent>
                <CardFooter className="flex-col text-center text-xs text-muted-foreground">
                    <p>Por ahora, solo se permite el acceso de invitado.</p>
                    <p className="mt-2">Funcionalidades de email y contraseña se agregarán pronto.</p>
                </CardFooter>
            </Card>
        </div>
    );
}
