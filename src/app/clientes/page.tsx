import PageHeader from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const clients = [
  {
    id: "CLI001",
    name: "Innovatech SA de CV",
    rfc: "INO1203045V6",
    email: "contacto@innovatech.com",
    phone: "55 1234 5678",
    docCount: 15,
  },
  {
    id: "CLI002",
    name: "Soluciones Futura",
    rfc: "SFU980715H87",
    email: "admin@solucionesfutura.mx",
    phone: "81 8765 4321",
    docCount: 8,
  },
  {
    id: "CLI003",
    name: "Grupo Constructor Alfa",
    rfc: "GCA011220B55",
    email: "info@gca.com",
    phone: "33 9876 5432",
    docCount: 22,
  },
  {
    id: "CLI004",
    name: "Café El Buen Sabor",
    rfc: "CBS850506A78",
    email: "elbuensabor@cafe.com",
    phone: "55 5555 5555",
    docCount: 4,
  },
];

export default function ClientesPage() {
  return (
    <>
      <PageHeader title="Clientes">
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          Agregar Cliente
        </Button>
      </PageHeader>
      
      <Card>
        <CardHeader>
          <CardTitle>Gestión de Clientes</CardTitle>
          <CardDescription>Busca, visualiza y administra los clientes de tu despacho.</CardDescription>
          <div className="pt-4">
            <Input placeholder="Buscar por nombre o RFC..." />
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>RFC</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Teléfono</TableHead>
                <TableHead className="text-center">Documentos</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clients.map((client) => (
                <TableRow key={client.id} className="cursor-pointer hover:bg-muted/50">
                  <TableCell className="font-medium">{client.name}</TableCell>
                  <TableCell className="font-mono text-xs">{client.rfc}</TableCell>
                  <TableCell>{client.email}</TableCell>
                  <TableCell>{client.phone}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant="secondary">{client.docCount}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
