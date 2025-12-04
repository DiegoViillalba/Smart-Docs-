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
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { collection, doc, setDoc, getDocs, query, where, addDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase/provider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';

export default function LoginPage() {
  const auth = useAuth();
  const firestore = useFirestore();
  const { user, isUserLoading, userError } = useUser();
  const router = useRouter();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'owner' | 'contador' | 'asistente' | 'cliente'>('contador');
  const [despachoNombre, setDespachoNombre] = useState('');
  const [despachoRfc, setDespachoRfc] = useState('');
  const [clienteRfc, setClienteRfc] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!isUserLoading && user) {
      router.push('/');
    }
  }, [user, isUserLoading, router]);

  useEffect(() => {
    if (userError) {
      if(isSignUp && userError.code === 'auth/email-already-in-use') {
         toast({
            variant: 'destructive',
            title: 'Email en uso',
            description: 'El correo electrónico ya está registrado. Intenta iniciar sesión.',
        });
      } else if (userError.code !== 'auth/invalid-credential') {
        toast({
            variant: 'destructive',
            title: 'Error de autenticación',
            description: userError.message || 'Ha ocurrido un error. Inténtalo de nuevo.',
        });
      }
      setIsProcessing(false);
    }
  }, [userError, toast, isSignUp]);
  
  const handleAuthAction = async () => {
    setIsProcessing(true);
    if (!auth || !firestore || !email || !password) {
      toast({
        variant: 'destructive',
        title: 'Campos requeridos',
        description: 'Por favor, introduce tu correo y contraseña.',
      });
      setIsProcessing(false);
      return;
    }

    if (isSignUp) {
      if (!name || !despachoRfc) {
        toast({
          variant: 'destructive',
          title: 'Campos requeridos',
          description: 'Por favor, completa todos los campos requeridos.',
        });
        setIsProcessing(false);
        return;
      }
      if (role === 'cliente' && !clienteRfc) {
         toast({
          variant: 'destructive',
          title: 'Campos requeridos',
          description: 'Debes proporcionar tu RFC personal o de empresa.',
        });
        setIsProcessing(false);
        return;
      }
       if (role !== 'cliente' && !despachoNombre) {
        toast({
          variant: 'destructive',
          title: 'Campo requerido',
          description: 'El nombre del despacho es necesario para roles de contador o dueño.',
        });
        setIsProcessing(false);
        return;
      }
      // --- Sign Up Logic ---
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const newUser = userCredential.user;
        
        console.log(`Processing Firestore entry for new user: ${newUser.uid}`);
        
        const despachosRef = collection(firestore, 'despachos');
        const q = query(despachosRef, where("rfc", "==", despachoRfc));
        const querySnapshot = await getDocs(q);

        let despachoId: string;
        let finalUserRole = role;

        if (querySnapshot.empty) {
            if (role === 'cliente') {
                toast({
                    variant: 'destructive',
                    title: 'Despacho no encontrado',
                    description: "No se encontró un despacho con el RFC proporcionado. Verifica el RFC o contacta al despacho.",
                });
                setIsProcessing(false);
                await newUser.delete();
                return;
            }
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
            
            finalUserRole = (role === 'contador' || role === 'asistente') ? role : 'owner';
            
            const configDocRef = doc(firestore, `despachos/${despachoId}/configuracionDespacho`, 'main');
            await setDoc(configDocRef, {
                despachoId: despachoId,
                cuentasContables: ["Ingresos por servicios", "Gastos de oficina", "Impuestos por pagar"],
            });

        } else {
            // Despacho exists, use its ID
            despachoId = querySnapshot.docs[0].id;
            console.log(`Associating user with existing despacho: ${despachoId}`);
        }

        const userDocRef = doc(firestore, `despachos/${despachoId}/usuarios`, newUser.uid);
        
        await setDoc(userDocRef, {
            uid: newUser.uid,
            despachoId: despachoId,
            nombre: name,
            email: newUser.email,
            rol: finalUserRole,
        });

        if (finalUserRole === 'cliente') {
            const clienteDocRef = doc(firestore, `despachos/${despachoId}/clientes`, newUser.uid);
            await setDoc(clienteDocRef, {
                id: newUser.uid, // Use auth uid as client id
                despachoId: despachoId,
                razonSocial: name,
                rfc: clienteRfc, // Use the client's own RFC
                email: newUser.email,
            }, { merge: true });
        }
        
        console.log("Firestore user and client (if applicable) documents created successfully.");
        toast({
          title: '¡Cuenta Creada!',
          description: 'Tu cuenta se ha creado exitosamente. Serás redirigido.',
        });
      } catch (e: any) {
        console.error("Error during sign up process: ", e);
        if (e.code !== 'auth/email-already-in-use') {
             toast({
                variant: 'destructive',
                title: 'Error de registro',
                description: e.message || 'No se pudo completar el registro.',
            });
        }
        setIsProcessing(false);
      }
    } else {
      // --- Sign In Logic ---
      try {
        await signInWithEmailAndPassword(auth, email, password);
      } catch(e: any) {
        console.error("Sign in error:", e);
        if (e.code === 'auth/invalid-credential') {
            toast({
                variant: 'destructive',
                title: 'Credenciales incorrectas',
                description: 'El correo electrónico o la contraseña no son válidos.',
            });
        }
        setIsProcessing(false);
      }
    }
  };

  const toggleAuthMode = () => {
    setIsSignUp(!isSignUp);
    setEmail('');
    setPassword('');
    setName('');
    setDespachoNombre('');
    setDespachoRfc('');
    setClienteRfc('');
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
                  <Label htmlFor="name">{role === 'cliente' ? 'Razón Social' : 'Nombre Completo'}</Label>
                  <Input id="name" type="text" placeholder={role === 'cliente' ? 'Tu Razón Social' : 'Tu nombre'} value={name} onChange={(e) => setName(e.target.value)} required disabled={isProcessing} />
                </div>

                {role === 'cliente' && (
                  <div className="space-y-2">
                    <Label htmlFor="clienteRfc">Tu RFC (Personal o de Empresa)</Label>
                    <Input id="clienteRfc" type="text" placeholder="Tu RFC" value={clienteRfc} onChange={(e) => setClienteRfc(e.target.value)} required disabled={isProcessing} />
                  </div>
                )}
                
                <div className="space-y-2">
                    <Label htmlFor="despachoRfc">{role === 'cliente' ? 'RFC del Despacho al que te unes' : 'RFC del Despacho'}</Label>
                    <Input id="despachoRfc" type="text" placeholder="RFC del despacho" value={despachoRfc} onChange={(e) => setDespachoRfc(e.target.value)} required disabled={isProcessing} />
                </div>
                
                {role !== 'cliente' && (
                    <div className="space-y-2">
                        <Label htmlFor="despachoNombre">Nombre del Despacho</Label>
                        <Input id="despachoNombre" type="text" placeholder="Mi Despacho Contable" value={despachoNombre} onChange={(e) => setDespachoNombre(e.target.value)} required disabled={isProcessing} />
                    </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="role">Tu Rol</Label>
                  <Select onValueChange={(value) => setRole(value as any)} defaultValue={role} disabled={isProcessing}>
                    <SelectTrigger id="role">
                      <SelectValue placeholder="Selecciona un rol" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="contador">Contador</SelectItem>
                      <SelectItem value="asistente">Asistente</SelectItem>
                      <SelectItem value="cliente">Cliente</SelectItem>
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
                  Al registrarte, si el RFC del despacho no existe, se creará uno nuevo y serás el administrador (owner). Los clientes deben usar un RFC de despacho ya existente.
              </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
