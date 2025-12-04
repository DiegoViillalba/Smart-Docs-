'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Camera, RefreshCcw, Check, Loader2 } from 'lucide-react';
import { Alert, AlertTitle, AlertDescription } from './ui/alert';

interface CameraCaptureProps {
  onCapture: (dataUri: string) => void;
  isProcessing: boolean;
}

export function CameraCapture({ onCapture, isProcessing }: CameraCaptureProps) {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  useEffect(() => {
    const getCameraPermission = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        setHasCameraPermission(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (error) {
        console.error('Error accessing camera:', error);
        setHasCameraPermission(false);
        toast({
          variant: 'destructive',
          title: 'Acceso a la Cámara Denegado',
          description: 'Por favor, habilita los permisos de la cámara en tu navegador.',
        });
      }
    };

    if (hasCameraPermission === null) {
      getCameraPermission();
    }
    
    return () => {
      // Cleanup: stop video stream when component unmounts
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    }

  }, [toast, hasCameraPermission]);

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
      }
    }
  };
  
  const handleRetake = () => {
    setCapturedImage(null);
  };

  const handleConfirm = () => {
    if (capturedImage) {
      onCapture(capturedImage);
    }
  };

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
  
  if (hasCameraPermission === null) {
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
          <Button onClick={handleCapture} className="w-16 h-16 rounded-full">
            <Camera className="h-8 w-8" />
            <span className="sr-only">Capturar</span>
          </Button>
        )}
      </div>
    </div>
  );
}
