"use client";

import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Shield, AlertTriangle, CheckCircle, Trash2, UserX, Eye, Sparkles } from 'lucide-react';
import { adminContentModerationAid, AdminContentModerationAidOutput } from '@/ai/flows/admin-content-moderation-aid';
import { useToast } from '@/hooks/use-toast';

const MOCK_REPORTS = [
  { id: '1', user: 'Spammer_123', reason: 'Inappropriate language', status: 'pending', content: 'Buy cheap coins now at scam-site.com' },
  { id: '2', user: 'Ghost_Rider', reason: 'Harassment', status: 'pending', content: 'Sending offensive messages to multiple users' },
  { id: '3', user: 'JaneDoe', reason: 'Nudity', status: 'reviewed', content: 'Potential adult content in bio photo' },
];

export function AdminDashboard() {
  const [reports, setReports] = useState(MOCK_REPORTS);
  const [isModerating, setIsModerating] = useState(false);
  const [aiResult, setAiResult] = useState<AdminContentModerationAidOutput | null>(null);
  const { toast } = useToast();

  const runModerationAI = async (text: string) => {
    setIsModerating(true);
    try {
      const result = await adminContentModerationAid({
        reportedContentText: text,
        contextDetails: "Reported by multiple users for violation of community standards on RanTok Video Chat."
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
          <h1 className="text-4xl font-bold text-foreground flex items-center gap-3">
            <Shield className="h-8 w-8 text-primary" /> RanTok Video Chat Admin
          </h1>
          <p className="text-muted-foreground mt-1">Global Content Moderation & User Management</p>
        </div>
        <div className="flex gap-4">
          <Badge variant="outline" className="text-sm px-4 py-1">Online: 1,242 Users</Badge>
          <Badge variant="outline" className="text-sm px-4 py-1">Pending Reports: {reports.filter(r => r.status === 'pending').length}</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="lg:col-span-2 shadow-xl border-none">
          <CardHeader>
            <CardTitle>Recent User Reports</CardTitle>
            <CardDescription>Review and take action on reported activities.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell className="font-medium">{report.user}</TableCell>
                    <TableCell>{report.reason}</TableCell>
                    <TableCell>
                      <Badge variant={report.status === 'pending' ? 'destructive' : 'secondary'}>
                        {report.status}
                      </Badge>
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
          </CardContent>
        </Card>

        <Card className="shadow-xl border-none bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" /> AI Moderation Aid
            </CardTitle>
            <CardDescription>Select a report to analyze with GenAI.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isModerating ? (
              <div className="flex flex-col items-center justify-center py-12 gap-4">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                <p className="text-sm text-muted-foreground">AI is reviewing content...</p>
              </div>
            ) : aiResult ? (
              <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">AI Summary</label>
                  <p className="text-sm">{aiResult.summary}</p>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Potential Violations</label>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {aiResult.potentialViolations.map((v, i) => (
                      <Badge key={i} variant="outline" className="text-[10px]">{v}</Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase text-muted-foreground">Suggested Action</label>
                  <p className="text-sm font-semibold text-primary">{aiResult.suggestedAction.replace('_', ' ').toUpperCase()}</p>
                </div>
                <Button className="w-full bg-primary" onClick={() => setAiResult(null)}>
                  Apply Action
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground opacity-50">
                <AlertTriangle className="h-10 w-10 mb-2" />
                <p className="text-sm">No analysis active</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
