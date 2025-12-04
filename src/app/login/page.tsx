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
import { initiateEmailSignUp, initiateEmailSignIn } from '@/firebase/non-blocking-login';
import { addDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { FirebaseError } from 'firebase/app';
import { collection, doc, setDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase/provider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// Hardcoded for now, in a real app this would be part of the signup flow
const FAKE_DESPACHO_ID_A = 'despacho-a-123';
const FAKE_DESPACHO_ID_B = 'despacho-b-456';


export default function LoginPage() {
  const auth = useAuth();
  const firestore = useFirestore();
  const { user, isUserLoading, userError } = useUser();
  const router = useRouter();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'owner' | 'contador' | 'asistente'>('contador');
  const [isSignUp, setIsSignUp] = useState(false);

  useEffect(() => {
    if (!isUserLoading && user) {
      router.push('/');
    }
  }, [user, isUserLoading, router]);

  useEffect(() => {
    if (userError) {
      // For any auth error, we show a message to the user.
      toast({
          variant: 'destructive',
          title: 'Error de autenticación',
          description: userError.code === 'auth/invalid-credential' ? 'Credenciales incorrectas.' : userError.message,
      });
    }
  }, [userError, toast]);

  const handleAuthAction = () => {
    if (!auth || !email || !password) {
      toast({
        variant: 'destructive',
        title: 'Campos requeridos',
        description: 'Por favor, introduce tu correo y contraseña.',
      });
      return;
    }

    if (isSignUp) {
      if (!name) {
        toast({
          variant: 'destructive',
          title: 'Campo requerido',
          description: 'Por favor, introduce tu nombre.',
        });
        return;
      }
      // Non-blocking call to create user
      initiateEmailSignUp(auth, email, password);
    } else {
      // Non-blocking call to sign in
      initiateEmailSignIn(auth, email, password);
    }
  };
  
  // This effect runs when a new user signs up and is authenticated.
  // It creates their corresponding document in Firestore.
  useEffect(() => {
    const createFirestoreUser = async () => {
        if (isSignUp && user && firestore) {
            console.log(`Creating Firestore entry for new user: ${user.uid}`);
            
            // We use setDoc with the user's UID to ensure the document ID matches the auth UID
            const userDocRef = doc(firestore, `despachos/${FAKE_DESPACHO_ID_A}/usuarios`, user.uid);
            
            const newUserDoc = {
                uid: user.uid,
                despachoId: FAKE_DESPACHO_ID_A, // Assign new users to a default despacho for now
                nombre: name,
                email: user.email,
                rol: role,
            };
            
            // This is a non-blocking write. The user will be redirected while this happens.
            // We use setDoc here instead of addDoc because we want to define the document ID ourselves (the UID).
            await setDoc(userDocRef, newUserDoc);
            
            // The main redirect is handled by the other useEffect watching the user state.
        }
    };
    createFirestoreUser();
    // We only want this to run when the user object appears AFTER a signup attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isSignUp, firestore]);



  const handleTestUserLogin = (testEmail: string) => {
    setEmail(testEmail);
    setPassword('password123');
  }

  const toggleAuthMode = () => {
    setIsSignUp(!isSignUp);
    setEmail('');
    setPassword('');
    setName('');
    setRole('contador');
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
              {isSignUp ? 'Crear Nueva Cuenta' : 'Bienvenido a Smart Docs MX'}
            </CardTitle>
            <CardDescription>
              {isSignUp ? 'Introduce tus datos para registrarte.' : 'Inicia sesión para administrar tu despacho.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isSignUp && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="name">Nombre Completo</Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Tu nombre"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Rol</Label>
                  <Select onValueChange={(value) => setRole(value as any)} defaultValue={role}>
                    <SelectTrigger id="role">
                      <SelectValue placeholder="Selecciona un rol" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="owner">Owner</SelectItem>
                      <SelectItem value="contador">Contador</SelectItem>
                      <SelectItem value="asistente">Asistente</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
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
            <Button className="w-full" onClick={handleAuthAction}>
              {isSignUp ? 'Crear Cuenta' : 'Iniciar Sesión'}
            </Button>

            <div className="relative">
                <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-2 text-muted-foreground">
                    O
                    </span>
                </div>
            </div>

            <Button variant="link" className="w-full" onClick={toggleAuthMode}>
                {isSignUp ? '¿Ya tienes una cuenta? Inicia Sesión' : '¿No tienes cuenta? Regístrate'}
            </Button>


          </CardContent>
          {!isSignUp && (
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
          )}
        </Card>
      </div>
    </div>
  );
}
