import { useEffect, useRef, useState } from "react";
import { Fingerprint, Video, ScanFace, MapPin, Camera, CheckCircle2, Loader2 } from "lucide-react";
import { field, cardBox } from "./lj-utils";

const Aadhaar = ({ data, set }: any) => {
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [err, setErr] = useState("");
  const verify = () => (otp === "123456" ? set({ aadhaarVerified: true }) : setErr("Incorrect OTP. Please try again."));
  return (
    <div className={cardBox} data-testid="lj-aadhaar">
      <p className="font-semibold text-foreground flex items-center gap-2 mb-3"><ScanFace className="w-5 h-5 text-primary" />Aadhaar Verification</p>
      <label className="flex gap-2 text-sm text-muted-foreground"><input type="checkbox" disabled={data.aadhaarVerified} checked={!!(data.aadhaarConsent || data.aadhaarVerified)} onChange={(e) => set({ aadhaarConsent: e.target.checked })} data-testid="lj-aadhaar-consent" />I consent to verify my identity via Aadhaar OTP / DigiLocker as per UIDAI guidelines.</label>
      {data.aadhaarVerified ? <p className="mt-3 text-emerald-600 font-semibold flex items-center gap-2" data-testid="lj-aadhaar-verified"><CheckCircle2 className="w-5 h-5" />Aadhaar identity verified</p>
        : !sent ? <button disabled={!data.aadhaarConsent} onClick={() => setSent(true)} className="mt-3 h-10 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50" data-testid="lj-aadhaar-send-otp">Send Aadhaar OTP</button>
        : <div className="mt-3 flex flex-wrap gap-2 items-center"><input className={`${field} w-40`} maxLength={6} placeholder="Enter OTP" value={otp} onChange={(e) => { setOtp(e.target.value.replace(/\D/g, "")); setErr(""); }} data-testid="lj-aadhaar-otp" />
            <button onClick={verify} className="h-11 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold" data-testid="lj-aadhaar-verify">Verify</button>
            <span className="text-xs text-amber-600">Test mode OTP: 123456</span>{err && <p className="w-full text-xs text-destructive" data-testid="lj-aadhaar-error">{err}</p>}</div>}
    </div>
  );
};

const Location = ({ data, set, prefill }: any) => {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const loc = data.location ?? { pincode: prefill.pincode ?? "" };
  const share = () => {
    if (!navigator.geolocation) return setErr("Location is not supported on this device.");
    setBusy(true); setErr("");
    navigator.geolocation.getCurrentPosition(
      (p) => { setBusy(false); set({ location: { ...loc, lat: +p.coords.latitude.toFixed(4), lng: +p.coords.longitude.toFixed(4), capturedAt: new Date().toISOString() } }); },
      () => { setBusy(false); setErr("Location permission was denied. Please allow location access and try again."); },
      { timeout: 15000 },
    );
  };
  return (
    <div className={cardBox} data-testid="lj-location">
      <div className="flex items-center justify-between gap-3 mb-2"><p className="font-semibold text-foreground flex items-center gap-2"><MapPin className="w-5 h-5 text-primary" />Location Match (Aadhaar address)</p>
        {loc.lat != null && <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-500 text-white flex items-center gap-1" data-testid="lj-location-captured"><CheckCircle2 className="w-3.5 h-3.5" />Captured</span>}</div>
      <p className="text-sm text-muted-foreground">{[prefill.city, prefill.state].filter(Boolean).join(", ") || "Address as per Aadhaar"}</p>
      <div className="flex flex-wrap items-end gap-3 mt-3">
        <div><p className="text-sm font-medium mb-1.5">Pincode (editable)</p><input className={`${field} w-40`} maxLength={6} value={loc.pincode ?? ""} onChange={(e) => set({ location: { ...loc, pincode: e.target.value.replace(/\D/g, "") } })} data-testid="lj-location-pincode" /></div>
        <button onClick={share} disabled={busy} className="h-11 px-5 rounded-xl border border-primary text-primary text-sm font-semibold flex items-center gap-2 hover:bg-primary/5" data-testid="lj-location-share">{busy && <Loader2 className="w-4 h-4 animate-spin" />}{loc.lat != null ? "Re-capture location" : "Share my location"}</button>
      </div>
      {err && <p className="text-xs text-destructive mt-2" data-testid="lj-location-error">{err}</p>}
    </div>
  );
};

const Selfie = ({ data, set }: any) => {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState("");
  const stop = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setOn(false); };
  useEffect(() => stop, []);
  const start = async () => {
    try { setErr(""); stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } }); setOn(true); setTimeout(() => { if (video.current) { video.current.srcObject = stream.current; video.current.play(); } }, 0); }
    catch { setErr("Camera access was denied or is unavailable. Please allow camera access and try again."); }
  };
  const capture = () => {
    const v = video.current; if (!v) return;
    const c = document.createElement("canvas"); c.width = 240; c.height = Math.round((240 * v.videoHeight) / (v.videoWidth || 1)) || 180;
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    set({ selfieCaptured: true, selfiePreview: c.toDataURL("image/jpeg", 0.6) }); stop();
  };
  return (
    <div className={cardBox} data-testid="lj-selfie">
      <p className="font-semibold text-foreground flex items-center gap-2 mb-3"><Camera className="w-5 h-5 text-primary" />Live Photo Check</p>
      <div className="mx-auto max-w-sm aspect-[4/3] rounded-2xl bg-slate-900 flex items-center justify-center overflow-hidden relative">
        {on ? <video ref={video} muted playsInline className="w-full h-full object-cover -scale-x-100" />
          : data.selfieCaptured ? <div className="text-center"><CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" /><p className="text-emerald-400 font-semibold mt-2" data-testid="lj-selfie-done">Live selfie captured</p></div>
          : <button onClick={start} className="h-11 px-5 rounded-xl bg-white text-slate-900 text-sm font-semibold" data-testid="lj-selfie-start">Open camera</button>}
      </div>
      {on && <div className="text-center mt-3"><button onClick={capture} className="h-11 px-6 rounded-xl bg-primary text-primary-foreground text-sm font-semibold" data-testid="lj-selfie-capture">Capture selfie</button></div>}
      {data.selfieCaptured && !on && <div className="text-center mt-3"><button onClick={start} className="text-sm text-primary font-medium" data-testid="lj-selfie-retake">Retake</button></div>}
      {err && <p className="text-xs text-destructive mt-2 text-center" data-testid="lj-selfie-error">{err}</p>}
    </div>
  );
};

const EkycStep = ({ data, set, prefill }: any) => (
  <div className="space-y-5" data-testid="lj-ekyc-step">
    <div className="rounded-2xl bg-primary/5 border border-primary/15 p-5 flex flex-wrap items-center justify-between gap-3">
      <div><p className="font-semibold text-foreground flex items-center gap-2"><Fingerprint className="w-5 h-5 text-primary" />E-KYC Verification</p><p className="text-sm text-muted-foreground">Fastest way to verify. You can switch to Video KYC anytime.</p></div>
      <button onClick={() => set({ videoKyc: !data.videoKyc })} className="text-sm font-semibold text-primary flex items-center gap-1.5" data-testid="lj-video-kyc"><Video className="w-4 h-4" />Can't complete? Video KYC</button>
    </div>
    {data.videoKyc && <p className="text-sm rounded-xl border border-border p-4 text-muted-foreground" data-testid="lj-video-kyc-note">Video KYC requested — the lender's KYC team will call you to schedule a short video verification. You can still complete E-KYC below.</p>}
    <Aadhaar data={data} set={set} />
    <Location data={data} set={set} prefill={prefill} />
    <Selfie data={data} set={set} />
  </div>
);

export default EkycStep;
