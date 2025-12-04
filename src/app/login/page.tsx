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
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { collection, doc, setDoc, getDocs, query, where, addDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase/provider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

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
  const [despachoNombre, setDespachoNombre] = useState('');
  const [despachoRfc, setDespachoRfc] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!isUserLoading && user) {
      router.push('/');
    }
  }, [user, isUserLoading, router]);

  useEffect(() => {
    if (userError) {
      toast({
          variant: 'destructive',
          title: 'Error de autenticación',
          description: userError.code === 'auth/invalid-credential' ? 'Credenciales incorrectas.' : 'Ha ocurrido un error. Inténtalo de nuevo.',
      });
      setIsProcessing(false);
    }
  }, [userError, toast]);
  
  const handleAuthAction = () => {
    setIsProcessing(true);
    if (!auth || !email || !password) {
      toast({
        variant: 'destructive',
        title: 'Campos requeridos',
        description: 'Por favor, introduce tu correo y contraseña.',
      });
      setIsProcessing(false);
      return;
    }

    if (isSignUp) {
      if (!name || !despachoNombre || !despachoRfc) {
        toast({
          variant: 'destructive',
          title: 'Campos requeridos',
          description: 'Por favor, completa todos los campos para el registro.',
        });
        setIsProcessing(false);
        return;
      }
      initiateEmailSignUp(auth, email, password);
    } else {
      initiateEmailSignIn(auth, email, password);
    }
  };
  
  useEffect(() => {
    const createFirestoreUserAndDespacho = async () => {
        if (isSignUp && user && firestore && !isProcessing) {
            console.log(`Processing Firestore entry for new user: ${user.uid}`);
            
            try {
                const despachosRef = collection(firestore, 'despachos');
                const q = query(despachosRef, where("rfc", "==", despachoRfc));
                const querySnapshot = await getDocs(q);

                let despachoId: string;
                let userRole = role;

                if (querySnapshot.empty) {
                    // Despacho doesn't exist, create it
                    console.log(`Creating new despacho: ${despachoNombre}`);
                    const newDespachoDoc = {
                        nombre: despachoNombre,
                        rfc: despachoRfc,
                        createdAt: new Date().toISOString(),
                        plan: 'demo',
                    };
                    const despachoDocRef = await addDoc(despachosRef, newDespachoDoc);
                    despachoId = despachoDocRef.id;
                    userRole = 'owner'; // First user of a new despacho is the owner
                    
                    // Create default configuration for the new despacho
                    const configDocRef = doc(firestore, `despachos/${despachoId}/configuracionDespacho`, 'main');
                    await setDoc(configDocRef, {
                        despachoId: despachoId,
                        cuentasContables: ["Ingresos por servicios", "Gastos de oficina", "Impuestos por pagar"],
                        periodosActivos: [],
                        parametrosExcel: ""
                    });

                } else {
                    // Despacho exists, use its ID
                    despachoId = querySnapshot.docs[0].id;
                    console.log(`Associating user with existing despacho: ${despachoId}`);
                }

                const userDocRef = doc(firestore, `despachos/${despachoId}/usuarios`, user.uid);
                
                const newUserDoc = {
                    uid: user.uid,
                    despachoId: despachoId,
                    nombre: name,
                    email: user.email,
                    rol: userRole, // Assign owner if new, or selected role if existing
                };
                
                await setDoc(userDocRef, newUserDoc);
                console.log("Firestore user document created successfully.");
                // Redirect is handled by the main useEffect watching user state
            } catch(e) {
                console.error("Error creating user/despacho document: ", e);
                toast({
                    variant: 'destructive',
                    title: 'Error de registro',
                    description: 'No se pudo crear el registro en la base de datos.',
                });
            } finally {
                setIsProcessing(false);
            }
        }
    };
    if (isSignUp && user && !isUserLoading) {
      createFirestoreUserAndDespacho();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isUserLoading, isSignUp]);

  const toggleAuthMode = () => {
    setIsSignUp(!isSignUp);
    setEmail('');
    setPassword('');
    setName('');
    setDespachoNombre('');
    setDespachoRfc('');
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
                  <Input id="name" type="text" placeholder="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} required disabled={isProcessing} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="despachoNombre">Nombre del Despacho</Label>
                        <Input id="despachoNombre" type="text" placeholder="Mi Despacho Contable" value={despachoNombre} onChange={(e) => setDespachoNombre(e.target.value)} required disabled={isProcessing} />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="despachoRfc">RFC del Despacho</Label>
                        <Input id="despachoRfc" type="text" placeholder="XAXX010101000" value={despachoRfc} onChange={(e) => setDespachoRfc(e.target.value)} required disabled={isProcessing} />
                    </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role">Tu Rol</Label>
                  <Select onValueChange={(value) => setRole(value as any)} defaultValue={role} disabled={isProcessing}>
                    <SelectTrigger id="role">
                      <SelectValue placeholder="Selecciona un rol" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="contador">Contador</SelectItem>
                      <SelectItem value="asistente">Asistente</SelectItem>
                      <SelectItem value="owner">Owner (si creas un nuevo despacho, este será tu rol)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Correo Electrónico</Label>
              <Input id="email" type="email" placeholder="tu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={isProcessing}/>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required disabled={isProcessing}/>
            </div>
            <Button className="w-full" onClick={handleAuthAction} disabled={isProcessing}>
              {isProcessing ? 'Procesando...' : (isSignUp ? 'Crear Cuenta' : 'Iniciar Sesión')}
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

            <Button variant="link" className="w-full" onClick={toggleAuthMode} disabled={isProcessing}>
                {isSignUp ? '¿Ya tienes una cuenta? Inicia Sesión' : '¿No tienes cuenta? Regístrate'}
            </Button>
          </CardContent>
          <CardFooter className="flex-col gap-2 text-sm">
              <p className="text-center text-xs text-muted-foreground">
                  Al registrarte, si el RFC del despacho no existe, se creará uno nuevo y serás el administrador (owner).
              </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
