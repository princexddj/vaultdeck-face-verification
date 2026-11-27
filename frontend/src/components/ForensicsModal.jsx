import React from "react";
import { X, Cpu, Shield, Activity, Database, CheckCircle2 } from "lucide-react";

export default function ForensicsModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        padding: "20px"
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "480px",
          backgroundColor: "#0D111A",
          borderRadius: "28px",
          border: "1px solid rgba(0, 245, 160, 0.3)",
          boxShadow: "0 25px 60px rgba(0, 0, 0, 0.9), 0 0 35px rgba(0, 245, 160, 0.15)",
          padding: "24px",
          color: "#FFFFFF",
          maxHeight: "90vh",
          overflowY: "auto"
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <Cpu size={22} color="#00F5A0" />
            <h3 style={{ fontSize: "17px", fontWeight: "800", letterSpacing: "0.5px" }}>
              MiniFASNet ONNX Engine Specs
            </h3>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              color: "#8E98AB",
              cursor: "pointer",
              padding: "4px"
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Specs Table */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div style={{ backgroundColor: "#141722", borderRadius: "16px", padding: "14px", border: "1px solid rgba(255, 255, 255, 0.06)" }}>
            <div style={{ fontSize: "11px", color: "#8E98AB", fontWeight: "700" }}>MODEL ARCHITECTURE</div>
            <div style={{ fontSize: "14px", fontWeight: "700", color: "#FFFFFF", marginTop: "4px" }}>
              MiniFASNetV2-SE (Squeeze-and-Excitation)
            </div>
            <div style={{ fontSize: "11px", color: "#00F5A0", marginTop: "2px" }}>
              Quantized INT8 / FP32 ONNX Runtime Engine
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <div style={{ backgroundColor: "#141722", borderRadius: "16px", padding: "12px", border: "1px solid rgba(255, 255, 255, 0.06)" }}>
              <div style={{ fontSize: "10px", color: "#8E98AB", fontWeight: "700" }}>MODEL SIZE</div>
              <div style={{ fontSize: "16px", fontWeight: "800", color: "#00F5A0", marginTop: "2px" }}>
                600 KB
              </div>
              <div style={{ fontSize: "10px", color: "#8E98AB" }}>Optimized for edge/mobile</div>
            </div>

            <div style={{ backgroundColor: "#141722", borderRadius: "16px", padding: "12px", border: "1px solid rgba(255, 255, 255, 0.06)" }}>
              <div style={{ fontSize: "10px", color: "#8E98AB", fontWeight: "700" }}>ACCURACY</div>
              <div style={{ fontSize: "16px", fontWeight: "800", color: "#00F5A0", marginTop: "2px" }}>
                98.20%
              </div>
              <div style={{ fontSize: "10px", color: "#8E98AB" }}>ROC-AUC 0.9984</div>
            </div>
          </div>

          <div style={{ backgroundColor: "#141722", borderRadius: "16px", padding: "14px", border: "1px solid rgba(255, 255, 255, 0.06)" }}>
            <div style={{ fontSize: "11px", color: "#8E98AB", fontWeight: "700" }}>INPUT PIPELINE</div>
            <div style={{ fontSize: "13px", color: "#FFFFFF", marginTop: "4px", lineHeight: "1.4" }}>
              Face Detector (YuNet/FaceDetectorYN 122KB) → 1.5x Expansion Bounding Box → Letterbox resize to 128×128 RGB → Reflection border padding → Normalized [0, 1] tensor.
            </div>
          </div>

          <div style={{ backgroundColor: "#141722", borderRadius: "16px", padding: "14px", border: "1px solid rgba(255, 255, 255, 0.06)" }}>
            <div style={{ fontSize: "11px", color: "#8E98AB", fontWeight: "700" }}>LOGIT CALCULATION FORMULA</div>
            <div style={{ fontFamily: "monospace", fontSize: "12px", color: "#A7FFEB", backgroundColor: "#0E1119", padding: "8px 12px", borderRadius: "8px", marginTop: "6px" }}>
              L_diff = Logit(Real) - Logit(Spoof)
              <br />
              IsReal = L_diff &gt;= 0.0
            </div>
          </div>

          <div style={{ backgroundColor: "#141722", borderRadius: "16px", padding: "14px", border: "1px solid rgba(255, 255, 255, 0.06)" }}>
            <div style={{ fontSize: "11px", color: "#8E98AB", fontWeight: "700", marginBottom: "8px" }}>
              PROTECTION AGAINST PRESENTATION ATTACKS
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#00F5A0" }}>
                <CheckCircle2 size={14} /> Screen Displays & Phone Replays
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#00F5A0" }}>
                <CheckCircle2 size={14} /> Color & B/W Printed Photo Attacks
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#00F5A0" }}>
                <CheckCircle2 size={14} /> Cutout & 3D Silicone Masks
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#00F5A0" }}>
                <CheckCircle2 size={14} /> Virtual Camera / Deepfake Injections
              </div>
            </div>
          </div>
        </div>

        <button
          onClick={onClose}
          style={{
            width: "100%",
            padding: "14px",
            borderRadius: "18px",
            backgroundColor: "#161B29",
            border: "1px solid rgba(0, 245, 160, 0.3)",
            color: "#00F5A0",
            fontSize: "13px",
            fontWeight: "700",
            cursor: "pointer",
            marginTop: "20px"
          }}
        >
          CLOSE INSPECTOR
        </button>
      </div>
    </div>
  );
}

