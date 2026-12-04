import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, Camera, Image as ImageIcon, AlertCircle, ArrowRight, RefreshCw } from 'lucide-react';
import { parseUPIString } from '../utils/upiParser';

export default function QRScannerModal({ isOpen, onClose, onTargetDetected, initialMode = 'camera' }) {
  const [activeTab, setActiveTab] = useState('camera');
  const [manualInput, setManualInput] = useState('');
  const [cameraError, setCameraError] = useState(null);
  const scannerRef = useRef(null);
  const fileInputRef = useRef(null);
  const mountedRef = useRef(true);
  const onTargetDetectedRef = useRef(onTargetDetected);

  useEffect(() => {
    onTargetDetectedRef.current = onTargetDetected;
  }, [onTargetDetected]);

  const stopScanner = useCallback(async () => {
    if (scannerRef.current) {
      try {
        const state = scannerRef.current.getState();
        // State 2 = SCANNING, State 3 = PAUSED
        if (state === 2 || state === 3) {
          await scannerRef.current.stop();
        }
      } catch (e) {
        // Ignore stop errors
      }
      try {
        scannerRef.current.clear();
      } catch (e) {
        // Ignore clear errors
      }
      scannerRef.current = null;
    }
  }, []);

  const handleDecodedText = useCallback(async (decodedText) => {
    await stopScanner();
    const parsed = parseUPIString(decodedText);
    if (parsed && parsed.isValid) {
      onTargetDetectedRef.current(parsed);
    } else {
      alert('Unrecognized QR format. Please scan a valid UPI QR code.');
    }
  }, [stopScanner]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialMode);
      setCameraError(null);
    }
  }, [isOpen, initialMode]);

  // Start camera when modal opens
  useEffect(() => {
    mountedRef.current = true;

    if (!isOpen || activeTab !== 'camera') {
      stopScanner();
      return;
    }

    const scannerElementId = 'html5-qrcode-reader';

    const startCamera = async () => {
      // Make sure the DOM element exists
      const el = document.getElementById(scannerElementId);
      if (!el) {
        setCameraError('Scanner element not ready. Please try again.');
        return;
      }

      // Clean up any previous scanner instance
      await stopScanner();

      try {
        setCameraError(null);
        const html5QrCode = new Html5Qrcode(scannerElementId, {
          verbose: false
        });
        scannerRef.current = html5QrCode;

        // Request the rear camera directly; device enumeration can be empty before permission is granted.
        const config = {
          fps: 10,

          // Use a large rectangular scanning area.
          qrbox: (viewfinderWidth, viewfinderHeight) => ({
            width: Math.floor(viewfinderWidth * 0.92),
            height: Math.floor(viewfinderHeight * 0.82)
          }),

          disableFlip: false
        };
        const onScanSuccess = (decodedText) => {
          if (!mountedRef.current) return;
          handleDecodedText(decodedText);
        };
        const onScanFailure = () => {};

        try {
          await html5QrCode.start(
            { facingMode: 'environment' },
            config,
            onScanSuccess,
            onScanFailure
          );
        } catch (rearCameraError) {
          // Desktops and some tablets have only a user-facing camera. Fall back
          // to an available device if the environment-facing constraint fails.
          const cameras = await Html5Qrcode.getCameras();
          if (!cameras.length) throw rearCameraError;
          const backCamera = cameras.find(({ label }) => /back|rear|environment/i.test(label));
          await html5QrCode.start(
            (backCamera || cameras[0]).id,
            config,
            onScanSuccess,
            onScanFailure
          );
        }
      } catch (err) {
        if (!mountedRef.current) return;
        console.warn('Camera error:', err);

        let errorMsg = 'Unable to start camera.';
        const errorText = `${err?.name || ''} ${err?.message || ''}`.toLowerCase();
        if (errorText.includes('permission') || errorText.includes('notallowed') || errorText.includes('denied')) {
          errorMsg = 'Camera permission denied. Please allow camera access in your browser settings and try again.';
        } else if (errorText.includes('notfound') || errorText.includes('no camera')) {
          errorMsg = 'No camera found on this device. Use the manual entry tab or upload a QR image.';
        } else if (errorText.includes('notreadable') || errorText.includes('trackstart')) {
          errorMsg = 'Camera is in use by another app. Close other apps using the camera and try again.';
        } else if (!window.isSecureContext) {
          errorMsg = 'Camera access requires HTTPS or localhost. Open this app over a secure connection.';
        }

        setCameraError(errorMsg);
      }
    };

    // Delay to ensure the DOM has rendered the scanner container
    const timer = setTimeout(startCamera, 500);

    return () => {
      mountedRef.current = false;
      clearTimeout(timer);
      stopScanner();
    };
  }, [isOpen, activeTab, stopScanner, handleDecodedText]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const hiddenId = 'hidden-file-reader';
      const el = document.getElementById(hiddenId);
      if (el) el.innerHTML = '';

      const html5QrCode = new Html5Qrcode(hiddenId, { verbose: false });
      const decodedText = await html5QrCode.scanFile(file, true);
      await html5QrCode.clear();
      handleDecodedText(decodedText);
    } catch (err) {
      alert('Could not detect a valid QR code in this image.');
    }
    // Reset file input so same file can be re-selected
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualInput.trim()) return;

    const parsed = parseUPIString(manualInput);
    if (parsed && parsed.isValid) {
      stopScanner();
      onTargetDetected(parsed);
    } else {
      alert('Please enter a valid UPI ID (e.g., name@upi) or 10-digit mobile number.');
    }
  };

  const handleRetryCamera = async () => {
    setCameraError(null);
    setActiveTab('manual');
    // Force re-mount by toggling tab
    setTimeout(() => setActiveTab('camera'), 100);
  };

  if (!isOpen) return null;

  

  return (
    <div className="scanner-screen fixed inset-0 z-50 flex flex-col bg-black text-white">

      {/* Hidden QR image scanner */}
      <div id="hidden-file-reader" className="hidden" />

      {/* FULL SCREEN CAMERA */}
      <section className="scanner-preview relative flex-1 min-h-0 overflow-hidden">

        {activeTab === 'camera' ? (
          <>
            {/* Camera feed */}
            <div
              id="html5-qrcode-reader"
              className="scanner-camera absolute inset-0 h-full w-full"
            />

            {/* TOP HEADER */}
            <div className="absolute top-0 left-0 right-0 z-20 flex items-center gap-4 px-5 pt-8">

              <button
                onClick={() => {
                  stopScanner();
                  onClose();
                }}
                className="w-10 h-10 flex items-center justify-center rounded-full bg-black/40 backdrop-blur text-white"
              >
                <X className="w-6 h-6" />
              </button>

              <h3 className="text-2xl sm:text-3xl font-extrabold drop-shadow-lg">
                Scan any QR code
              </h3>

            </div>

            {/* CAMERA ERROR */}
            {cameraError && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/95 p-6 text-center">

                <AlertCircle className="w-12 h-12 text-amber-400 mb-4" />

                <p className="text-sm text-white mb-5">
                  {cameraError}
                </p>

                <button
                  onClick={handleRetryCamera}
                  className="px-5 py-3 rounded-full bg-cyan-400 text-black font-bold"
                >
                  <RefreshCw className="inline w-4 h-4 mr-2" />
                  Retry camera
                </button>

              </div>
            )}

            {/* CAMERA CONTROLS */}
            {!cameraError && (
              <div className="absolute bottom-0 left-0 right-0 z-20 flex justify-around items-center px-4 pb-7 pt-16 bg-gradient-to-t from-black/80 to-transparent">

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
                    <ImageIcon className="w-6 h-6" />
                  </span>
                  <span className="text-sm font-semibold">Gallery</span>
                </button>

                <button
                  onClick={() => setActiveTab('manual')}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
                    <Camera className="w-6 h-6" />
                  </span>
                  <span className="text-sm font-semibold">Enter UPI</span>
                </button>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center">
                    <svg
                      viewBox="0 0 24 24"
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3z" />
                    </svg>
                  </span>
                  <span className="text-sm font-semibold">Scan image</span>
                </button>

              </div>
            )}

          </>
        ) : (

          /* MANUAL UPI ENTRY */
          <div className="h-full flex flex-col justify-center px-5">

            <h3 className="text-2xl font-bold mb-2">
              Enter UPI details
            </h3>

            <p className="text-sm text-slate-400 mb-6">
              Pay using a UPI ID or mobile number
            </p>

            <form
              onSubmit={handleManualSubmit}
              className="bg-slate-900 rounded-3xl p-5 border border-white/10"
            >

              <label className="text-sm font-semibold block mb-2">
                UPI ID or mobile number
              </label>

              <input
                type="text"
                placeholder="name@upi or 9876543210"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                className="w-full p-4 rounded-xl bg-slate-800 border border-slate-700 text-white"
                autoFocus
              />

              <button
                type="submit"
                className="w-full mt-4 p-4 rounded-xl bg-cyan-400 text-black font-bold"
              >
                Proceed to pay
                <ArrowRight className="inline ml-2 w-5 h-5" />
              </button>

            </form>

            <button
              onClick={() => setActiveTab('camera')}
              className="mt-5 text-cyan-300 text-sm"
            >
              Back to scanner
            </button>

          </div>

        )}

      </section>

      {/* BOTTOM PAYMENT SHORTCUTS */}

      <div className="scanner-footer shrink-0 px-5 pt-4 pb-6 space-y-3">

        <input
          type="file"
          accept="image/*"
          
          ref={fileInputRef}
          onChange={handleFileUpload}
          className="hidden"
        />

        <button
          onClick={() => setActiveTab('manual')}
          className="w-full flex items-center justify-between rounded-full bg-[#303030] border border-white/20 px-5 py-4 font-bold text-white shadow-lg"
        >
          <span>Enter Mobile Number to Pay</span>
          <ArrowRight className="w-5 h-5 text-cyan-300" />
        </button>

        <div className="flex items-center gap-3 rounded-2xl border border-cyan-400/30 bg-gradient-to-r from-emerald-950 to-cyan-950 p-4">

          <div className="w-11 h-11 rounded-xl bg-cyan-300/10 flex items-center justify-center text-cyan-300">
            <svg
              viewBox="0 0 24 24"
              className="w-7 h-7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>

          <div>
            <p className="font-bold text-sm">
              Secure payments with ApexPay
            </p>
            <p className="text-xs text-slate-300">
              Demo payment environment
            </p>
          </div>

        </div>

      </div>

    </div>
  );

  
}
