'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Camera, RefreshCcw, Check, Loader2, ShieldAlert } from 'lucide-react';
import { Alert, AlertTitle, AlertDescription } from './ui/alert';

interface CameraCaptureProps {
  onCapture: (dataUri: string) => void;
  isProcessing: boolean;
  isOpen: boolean;
}

export function CameraCapture({ onCapture, isProcessing, isOpen }: CameraCaptureProps) {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isSecureContext, setIsSecureContext] = useState<boolean>(false);

  useEffect(() => {
    // Check for secure context only once on the client side.
    setIsSecureContext(window.isSecureContext);
  }, []);

  const cleanupStream = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  }, [stream]);

  const startStream = useCallback(async () => {
    if (stream) return; // Already streaming
    
    // Ensure we are in a secure context before asking for camera.
    if (!isSecureContext) {
      return;
    }

    try {
        const newStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        setHasCameraPermission(true);
        if (videoRef.current) {
            videoRef.current.srcObject = newStream;
        }
        setStream(newStream);
    } catch (error) {
        console.error('Error accessing camera:', error);
        setHasCameraPermission(false);
        toast({
          variant: 'destructive',
          title: 'Acceso a la Cámara Denegado',
          description: 'Por favor, habilita los permisos de la cámara en tu navegador.',
        });
    }
  }, [stream, toast, isSecureContext]);

  useEffect(() => {
    if (isOpen && hasCameraPermission !== false && isSecureContext) {
      startStream();
    } else {
      cleanupStream();
    }
    
    // Final cleanup when the component unmounts completely
    return () => {
      cleanupStream();
    }
  }, [isOpen, hasCameraPermission, isSecureContext, startStream, cleanupStream]);

  const handleCapture = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
        const dataUri = canvas.toDataURL('image/jpeg');
        setCapturedImage(dataUri);
        cleanupStream(); // Stop the stream after capture
      }
    }
  };
  
  const handleRetake = () => {
    setCapturedImage(null);
    startStream(); // Restart the stream to take another picture
  };

  const handleConfirm = () => {
    if (capturedImage) {
      onCapture(capturedImage);
    }
  };

  if (!isSecureContext && isOpen) {
    return (
      <Alert variant="destructive">
        <ShieldAlert className="h-4 w-4" />
        <AlertTitle>Conexión No Segura</AlertTitle>
        <AlertDescription>
          El acceso a la cámara solo está permitido en conexiones seguras (HTTPS). Por favor, accede a esta página desde una URL segura.
        </AlertDescription>
      </Alert>
    );
  }
  
  if (hasCameraPermission === false) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Acceso a la Cámara Requerido</AlertTitle>
        <AlertDescription>
          No se pudo acceder a la cámara. Por favor, verifica los permisos en la configuración de tu navegador.
        </AlertDescription>
      </Alert>
    );
  }
  
  if (isOpen && hasCameraPermission === null && isSecureContext) {
     return (
        <div className="flex items-center justify-center p-8">
            <Loader2 className="h-6 w-6 animate-spin mr-2" />
            Iniciando cámara...
        </div>
     );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="w-full relative">
        {capturedImage ? (
          <img src={capturedImage} alt="Captura" className="rounded-md w-full" />
        ) : (
          <video ref={videoRef} className="w-full aspect-video rounded-md bg-black" autoPlay muted playsInline />
        )}
        <canvas ref={canvasRef} className="hidden"></canvas>
      </div>

      <div className="flex w-full justify-center gap-4">
        {capturedImage ? (
          <>
            <Button variant="outline" onClick={handleRetake} disabled={isProcessing}>
              <RefreshCcw className="mr-2 h-4 w-4" />
              Repetir
            </Button>
            <Button onClick={handleConfirm} disabled={isProcessing}>
              {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
              Confirmar y Analizar
            </Button>
          </>
        ) : (
          <Button onClick={handleCapture} className="w-16 h-16 rounded-full" disabled={!stream}>
            <Camera className="h-8 w-8" />
            <span className="sr-only">Capturar</span>
          </Button>
        )}
      </div>
    </div>
  );
}
