
"use client";

import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Shield, AlertTriangle, UserX, Eye, Sparkles, Inbox } from 'lucide-react';
import { adminContentModerationAid, AdminContentModerationAidOutput } from '@/ai/flows/admin-content-moderation-aid';
import { useToast } from '@/hooks/use-toast';

// Eliminados los MOCK_REPORTS para evitar confusión con bots
export function AdminDashboard() {
  const [reports, setReports] = useState<any[]>([]);
  const [isModerating, setIsModerating] = useState(false);
  const [aiResult, setAiResult] = useState<AdminContentModerationAidOutput | null>(null);
  const { toast } = useToast();

  const runModerationAI = async (text: string) => {
    setIsModerating(true);
    try {
      const result = await adminContentModerationAid({
        reportedContentText: text,
        contextDetails: "Reported by real users for violation of community standards on RanTok."
      });
      setAiResult(result);
    } catch (error) {
      toast({
        title: "AI Analysis Failed",
        description: "Could not connect to the moderation engine.",
        variant: "destructive"
      });
    } finally {
      setIsModerating(false);
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-bold text-white flex items-center gap-3">
            <Shield className="h-8 w-8 text-primary" /> RanTok Admin
          </h1>
          <p className="text-muted-foreground mt-1">Supervisión en Tiempo Real de Humanos</p>
        </div>
        <div className="flex gap-4">
          <Badge variant="outline" className="text-sm px-4 py-1">Lobby Global Activo</Badge>
          <Badge variant="outline" className="text-sm px-4 py-1">Reportes Reales: {reports.length}</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2 shadow-xl border-white/5 bg-white/[0.02]">
          <CardHeader>
            <CardTitle>Reportes de Usuarios Reales</CardTitle>
            <CardDescription>Solo se muestran incidencias enviadas por personas.</CardDescription>
          </CardHeader>
          <CardContent>
            {reports.length === 0 ? (
              <div className="py-20 flex flex-col items-center justify-center text-muted-foreground gap-4">
                <Inbox className="h-12 w-12 opacity-20" />
                <p className="text-sm font-medium uppercase tracking-widest opacity-40">No hay reportes activos</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead>Usuario</TableHead>
                    <TableHead>Motivo</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reports.map((report) => (
                    <TableRow key={report.id} className="border-white/5 hover:bg-white/[0.02]">
                      <TableCell className="font-medium">{report.user}</TableCell>
                      <TableCell>{report.reason}</TableCell>
                      <TableCell>
                        <Badge variant="destructive">Pendiente</Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button variant="outline" size="icon" onClick={() => runModerationAI(report.content)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="icon" className="text-destructive border-destructive/20 hover:bg-destructive/10">
                          <UserX className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-xl border-none bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" /> Asistente de IA
            </CardTitle>
            <CardDescription>Análisis de contenido real.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isModerating ? (
              <div className="flex flex-col items-center justify-center py-12 gap-4">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                <p className="text-sm text-muted-foreground">Analizando evidencias...</p>
              </div>
            ) : aiResult ? (
              <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Resumen IA</label>
                  <p className="text-sm">{aiResult.summary}</p>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Violaciones</label>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {aiResult.potentialViolations.map((v, i) => (
                      <Badge key={i} variant="outline" className="text-[10px]">{v}</Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Sugerencia</label>
                  <p className="text-sm font-semibold text-primary">{aiResult.suggestedAction.replace('_', ' ').toUpperCase()}</p>
                </div>
                <Button className="w-full bg-primary" onClick={() => setAiResult(null)}>
                  Cerrar Caso
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground opacity-20">
                <AlertTriangle className="h-10 w-10 mb-2" />
                <p className="text-sm">Selecciona un reporte real</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
