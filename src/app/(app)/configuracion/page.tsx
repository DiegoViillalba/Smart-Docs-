import PageHeader from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlusCircle, Trash2 } from "lucide-react";

const cuentasContables = [
    { id: '101', name: 'Caja' },
    { id: '102', name: 'Bancos' },
    { id: '105', name: 'Clientes' },
    { id: '201', name: 'Proveedores' },
    { id: '401', name: 'Ventas Nacionales' },
];

export default function ConfiguracionPage() {
    return (
        <>
            <PageHeader title="Configuración del Despacho" />
            <Tabs defaultValue="general">
                <TabsList className="grid w-full grid-cols-2 sm:w-[400px]">
                    <TabsTrigger value="general">General</TabsTrigger>
                    <TabsTrigger value="cuentas">Cuentas Contables</TabsTrigger>
                </TabsList>
                <TabsContent value="general">
                    <Card>
                        <CardHeader>
                            <CardTitle>Información del Despacho</CardTitle>
                            <CardDescription>Actualiza los datos de tu firma contable.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="despachoNombre">Nombre del Despacho</Label>
                                <Input id="despachoNombre" defaultValue="Contadores Asociados de México, S.C." />
                            </div>
                             <div className="space-y-2">
                                <Label htmlFor="despachoRfc">RFC</Label>
                                <Input id="despachoRfc" defaultValue="CAM010101XYZ" />
                            </div>
                            <Button>Guardar Cambios</Button>
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="cuentas">
                    <Card>
                        <CardHeader>
                            <CardTitle>Catálogo de Cuentas</CardTitle>
                            <CardDescription>
                                Administra las cuentas contables para clasificar las líneas de documentos.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center gap-2 mb-4">
                                <Input placeholder="Nueva cuenta contable..." className="max-w-xs" />
                                <Button variant="outline" size="icon">
                                    <PlusCircle className="h-4 w-4" />
                                </Button>
                            </div>
                            <Separator />
                            <ul className="divide-y divide-border">
                                {cuentasContables.map(cuenta => (
                                    <li key={cuenta.id} className="flex items-center justify-between py-3 px-1">
                                        <div className="flex items-center gap-4">
                                            <span className="font-mono text-sm text-muted-foreground">{cuenta.id}</span>
                                            <span className="font-medium">{cuenta.name}</span>
                                        </div>
                                        <Button variant="ghost" size="icon">
                                            <Trash2 className="h-4 w-4 text-destructive" />
                                        </Button>
                                    </li>
                                ))}
                            </ul>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </>
    )
}
