import React from "react";
import axios from "axios";
import { ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function getToken() {
  try {
    return window.localStorage.getItem("operator_token") || "";
  } catch {
    return "";
  }
}

function setToken(token) {
  try {
    window.localStorage.setItem("operator_token", token);
  } catch {
    // ignore
  }
}

export default function OperatorGate({ children }) {
  const [pin, setPin] = React.useState("");
  const [token, setTokenState] = React.useState(() => getToken());
  const [checking, setChecking] = React.useState(true);

  const authHeaders = React.useMemo(
    () => (token ? { Authorization: `Bearer ${token}` } : {}),
    [token]
  );

  React.useEffect(() => {
    let cancelled = false;
    async function check() {
      if (!token) {
        setChecking(false);
        return;
      }
      try {
        await axios.get(`${API}/operators/me`, { headers: authHeaders });
        if (!cancelled) setChecking(false);
      } catch {
        setToken("");
        setTokenState("");
        if (!cancelled) setChecking(false);
      }
    }
    check();
    return () => {
      cancelled = true;
    };
  }, [token, authHeaders]);

  const login = async () => {
    try {
      const res = await axios.post(`${API}/operators/login`, { pin });
      setToken(res.data.token);
      setTokenState(res.data.token);
      setPin("");
      toast({ title: "Login berhasil" });
    } catch {
      toast({ title: "PIN salah", variant: "destructive" });
    }
  };

  if (checking) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="text-sm text-muted-foreground">Memeriksa akses operator...</div>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <Card className="border-neutral-200">
          <CardHeader>
            <CardTitle className="text-lg">Masuk Operator</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-[280px_180px] md:items-end">
            <div>
              <Label>PIN</Label>
              <Input
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Masukkan PIN"
                type="password"
              />
              <div className="mt-1 text-xs text-muted-foreground">
                PIN seed awal: <b>170304</b>
              </div>
            </div>
            <Button
              className="rounded-full bg-neutral-900 text-white hover:bg-neutral-800"
              onClick={login}
            >
              <ShieldCheck className="mr-2 h-4 w-4" /> Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children({ token, authHeaders, logout: () => { setToken(""); setTokenState(""); } })}</>;
}
