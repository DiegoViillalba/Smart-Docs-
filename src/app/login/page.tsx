'use client';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Icons } from '@/components/icons';
import { useAuth, useUser } from '@/firebase';
import { initiateEmailSignIn, initiateEmailSignUp } from '@/firebase/non-blocking-login';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { FirebaseError } from 'firebase/app';

export default function LoginPage() {
  const auth = useAuth();
  const { user, isUserLoading, userError } = useUser();
  const router = useRouter();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (!isUserLoading && user) {
      router.push('/');
    }
  }, [user, isUserLoading, router]);

  useEffect(() => {
    if (userError) {
      // This is the key change: we check the error code and decide whether to show a toast
      // or attempt to create a new user.
      if (userError instanceof FirebaseError && userError.code === 'auth/invalid-credential') {
        if (auth && email && password) {
          // If the sign-in attempt failed because the user doesn't exist, we create them.
          // The onAuthStateChanged listener will then pick up the new user and redirect.
          initiateEmailSignUp(auth, email, password);
        }
      } else {
        // For any other auth error, we show a message to the user.
        toast({
            variant: 'destructive',
            title: 'Error de autenticación',
            description: userError.message || 'Credenciales incorrectas. Por favor, inténtalo de nuevo.',
        });
      }
    }
  }, [userError, toast, auth, email, password]);

  const handleLogin = () => {
    if (auth && email && password) {
      initiateEmailSignIn(auth, email, password);
    }
  };

  const handleTestUserLogin = (testEmail: string) => {
    setEmail(testEmail);
    setPassword('password123');
  }

  if (isUserLoading || (!isUserLoading && user)) {
    return (
        <div className="flex h-screen w-full items-center justify-center">
            <Icons.logo className="h-16 w-16 animate-spin text-primary" />
        </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <Card>
          <CardHeader className="text-center">
            <Icons.logo className="mx-auto h-12 w-12 text-primary" />
            <CardTitle className="mt-4 text-2xl">
              Bienvenido a Smart Docs MX
            </CardTitle>
            <CardDescription>
              Inicia sesión para administrar tu despacho.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Correo Electrónico</Label>
              <Input
                id="email"
                type="email"
                placeholder="tu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button className="w-full" onClick={handleLogin}>
              Iniciar Sesión
            </Button>
          </CardContent>
          <CardFooter className="flex-col gap-4 text-sm">
            <CardDescription>O ingresa con un usuario de prueba:</CardDescription>
            <div className="flex w-full gap-2">
                 <Button variant="outline" className="w-full" onClick={() => handleTestUserLogin('owner@despacho-a.com')}>
                    Owner (Despacho A)
                </Button>
                <Button variant="outline" className="w-full" onClick={() => handleTestUserLogin('contador@despacho-b.com')}>
                    Contador (Despacho B)
                </Button>
            </div>
             <p className="mt-2 text-center text-xs text-muted-foreground">
                (La contraseña para ambos es: <strong>password123</strong>)
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
