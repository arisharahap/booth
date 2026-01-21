import React from "react";
import axios from "axios";
import { Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageProvider";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

async function chunkUpload({ file, authHeaders, meta, onProgress }) {
  const chunkSize = 512 * 1024; // 512KB
  const totalChunks = Math.ceil(file.size / chunkSize);

  const initRes = await axios.post(
    `${API}/frames/upload/init`,
    {
      filename: file.name,
      content_type: file.type,
      total_bytes: file.size,
      total_parts: totalChunks,
      meta,
    },
    { headers: authHeaders }
  );

  const uploadId = initRes.data.upload_id;

  for (let part = 0; part < totalChunks; part++) {
    const start = part * chunkSize;
    const end = Math.min(file.size, start + chunkSize);
    const blob = file.slice(start, end);

    const form = new FormData();
    form.append("upload_id", uploadId);
    form.append("part_number", String(part + 1));
    form.append("chunk", blob, file.name);

    await axios.post(`${API}/frames/upload/part`, form, {
      headers: { ...authHeaders },
    });

    onProgress?.(Math.round(((part + 1) / totalChunks) * 100));
  }

  const complete = await axios.post(
    `${API}/frames/upload/complete`,
    { upload_id: uploadId },
    { headers: authHeaders }
  );

  return complete.data;
}

async function updateFrame({ id, patch, authHeaders }) {
  const res = await axios.patch(`${API}/admin/frames/${id}`, patch, {
    headers: authHeaders,
  });
  return res.data;
}


export default function FrameManager({ authHeaders }) {
  const { t } = useLanguage();
  const [frames, setFrames] = React.useState([]);

  const [name, setName] = React.useState("");
  const [tags, setTags] = React.useState("");
  const [active, setActive] = React.useState(true);
  const [file, setFile] = React.useState(null);

  const [progress, setProgress] = React.useState(0);
  const [uploading, setUploading] = React.useState(false);

  const loadFrames = React.useCallback(async () => {
    try {
      const res = await axios.get(`${API}/admin/frames`, { headers: authHeaders });
      setFrames(Array.isArray(res.data) ? res.data : []);
    } catch {
      setFrames([]);
    }
  }, [authHeaders]);
  // eslint-disable-next-line react-hooks/exhaustive-deps

  React.useEffect(() => {
    loadFrames();
  }, [loadFrames]);

  const onUpload = async () => {
    if (!file) {
      toast({ title: "Pilih file PNG dulu", variant: "destructive" });
      return;
    }
    if (!file.type.includes("png")) {
      toast({ title: "Hanya PNG transparan", variant: "destructive" });
      return;
    }

    setUploading(true);
    setProgress(0);
    try {
      const meta = {
        name: name || file.name.replace(/\.[^.]+$/, ""),
        tags: tags
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        active,
        variants: {
          r2: { width: 750, height: 1050 },
          r4: { width: 1200, height: 1800 },
        },
      };

      await chunkUpload({
        file,
        authHeaders,
        meta,
        onProgress: setProgress,
      });

      toast({ title: "Upload berhasil" });
      setName("");
      setTags("");
      setActive(true);
      setFile(null);
      setProgress(0);
      loadFrames();
    } catch (e) {
      toast({
        title: "Upload gagal",
        description: e?.response?.data?.detail || "Coba lagi",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const toggleActive = async (f) => {
    try {
      const next = await updateFrame({
        id: f.id,
        patch: { active: !f.active },
        authHeaders,
      });
      setFrames((prev) => prev.map((x) => (x.id === f.id ? next : x)));
      toast({
        title: `Frame ${next.active ? "diaktifkan" : "dinonaktifkan"}`,
      });
    } catch (e) {
      toast({
        title: "Gagal update",
        description: e?.response?.data?.detail || "Coba lagi",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">

      <Card className="border-neutral-200">
        <CardHeader>
          <CardTitle className="text-lg">{t("admin_upload")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>{t("admin_choose_file")}</Label>
            <Input
              type="file"
              accept="image/png"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            <div className="mt-1 text-xs text-muted-foreground">
              Sistem akan membuat 2R (750×1050) dan 4R (1200×1800).
            </div>
          </div>

          <div>
            <Label>{t("admin_frame_name")}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Halloween Gold" />
          </div>

          <div>
            <Label>{t("admin_frame_tags")}</Label>
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Halloween, Elegant" />
          </div>

          <div className="flex items-center justify-between rounded-xl border p-3">
            <div>
              <div className="text-sm font-semibold">{t("admin_active")}</div>
              <div className="text-xs text-muted-foreground">Frame aktif akan tampil di galeri publik.</div>
            </div>
            <Switch checked={active} onCheckedChange={setActive} />
          </div>

          {uploading ? (
            <div className="space-y-2">
              <div className="text-sm font-semibold">Uploading... {progress}%</div>
              <Progress value={progress} />
            </div>
          ) : null}

          <Button
            className="w-full rounded-full bg-neutral-900 text-white hover:bg-neutral-800"
            onClick={onUpload}
            disabled={uploading}
          >
            <Upload className="mr-2 h-4 w-4" /> Upload
          </Button>
        </CardContent>
      </Card>

      <Card className="border-neutral-200">
        <CardHeader>
          <CardTitle className="text-lg">Daftar Frame</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {frames.length === 0 ? (
            <div className="text-sm text-muted-foreground">Belum ada frame di server.</div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {frames.map((f) => (
              <div key={f.id} className="rounded-2xl border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-neutral-900">{f.name}</div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {(f.tags || []).join(", ") || "-"}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    className="h-9 rounded-full"
                    onClick={() => toggleActive(f)}
                  >
                    {f.active ? "Nonaktifkan" : "Aktifkan"}
                  </Button>
                </div>

                {f.urls?.r4 ? (
                  <div className="mt-2 aspect-[2/3] overflow-hidden rounded-xl border bg-muted">
                    <img src={f.urls.r4} alt={f.name} className="h-full w-full object-contain" />
                  </div>
                ) : null}

                <div className="mt-2 text-xs text-muted-foreground">
                  Status: <b>{f.active ? "aktif" : "nonaktif"}</b>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
