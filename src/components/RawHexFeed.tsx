"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  active: boolean;
  txHash?: string;
  className?: string;
}

/**
 * Live-scrolling raw hex dump that shows the "engine" working.
 * When active, streams realistic-looking calldata, selector decoding,
 * and memory slot reads. Stops when audit completes.
 */
export default function RawHexFeed({ active, txHash, className = "" }: Props) {
  const [lines, setLines] = useState<string[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!active) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }

    setLines([]);
    const hashPrefix = txHash?.slice(0, 10) ?? "0x00000000";

    const generators = [
      () => `FETCH  tx/${hashPrefix}…${rand(4)} → ${randBytes(32)}`,
      () => `DECODE selector=${randBytes(4)} → ${randSelector()}`,
      () => `SLOAD  slot[${randHex(2)}] = ${randBytes(32)}`,
      () => `MLOAD  offset=0x${randHex(3)} len=0x${randHex(2)} → ${randBytes(16)}…`,
      () => `CALL   ${randAddr()} value=${randHex(4)} gas=${randInt(21000, 500000)}`,
      () => `LOG${randInt(0, 4)}   topic[0]=${randBytes(32)}`,
      () => `SSTORE slot[${randHex(2)}] ← ${randBytes(32)}`,
      () => `TRACE  depth=${randInt(1, 5)} op=${randOp()} pc=${randInt(0, 4096)} gas=${randInt(100, 50000)}`,
      () => `KECCAK input=${randBytes(8)}… → ${randBytes(32)}`,
      () => `CHECK  pattern=reentrancy slot=${randHex(2)} value=${randBytes(4)}`,
    ];

    intervalRef.current = setInterval(() => {
      const gen = generators[Math.floor(Math.random() * generators.length)];
      setLines((p) => {
        const next = [...p, gen()];
        return next.length > 80 ? next.slice(-80) : next;
      });
    }, 120);

    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [active, txHash]);

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [lines]);

  return (
    <div className={`border border-grid bg-surface-0 overflow-hidden flex flex-col ${className}`}>
      <div className="flex items-center justify-between px-2 h-6 border-b border-grid bg-surface-2">
        <span className="text-[10px] text-label-3">RAW TRACE</span>
        <div className="flex items-center gap-1.5">
          {active && <div className="w-1 h-1 rounded-full bg-green animate-pulse" />}
          <span className="text-[10px] text-label-3">{active ? "STREAMING" : "IDLE"}</span>
        </div>
      </div>
      <div ref={ref} className="flex-1 overflow-y-auto px-2 py-1 text-[9px] leading-[14px] text-label-3">
        {lines.length === 0 ? (
          <span className="text-label-3/40">waiting for audit…</span>
        ) : (
          lines.map((l, i) => (
            <div key={i} className="hover:text-label-2 hover:bg-surface-1">
              <span className="text-label-3/30 mr-1.5">{String(i).padStart(4, "0")}</span>
              {l}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function rand(n: number) { return Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join(""); }
function randHex(bytes: number) { return rand(bytes * 2); }
function randBytes(n: number) { return `0x${randHex(n)}`; }
function randAddr() { return `0x${randHex(20)}`; }
function randInt(min: number, max: number) { return String(min + Math.floor(Math.random() * (max - min))); }

function randSelector() {
  const sigs = ["transfer(address,uint256)", "approve(address,uint256)", "swap(uint256,uint256,address,bytes)", "balanceOf(address)", "getReserves()", "mint(address)", "burn(address,uint256)", "multicall(bytes[])"];
  return sigs[Math.floor(Math.random() * sigs.length)];
}

function randOp() {
  const ops = ["SLOAD", "SSTORE", "CALL", "DELEGATECALL", "STATICCALL", "MSTORE", "MLOAD", "SHA3", "JUMP", "JUMPI", "RETURN", "REVERT", "LOG2"];
  return ops[Math.floor(Math.random() * ops.length)];
}
