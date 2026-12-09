"use client";

import { useEffect, useMemo, useState } from "react";
import { Newsreader, Instrument_Sans } from "next/font/google";

const NAMA = "Syafiy"; // ganti dengan nama lengkap jika perlu
const NIM = "ISI_NIM_KAMU"; // ganti dengan NIM kamu

const serif = Newsreader({ subsets: ["latin"], display: "swap" });
const sans = Instrument_Sans({ subsets: ["latin"], display: "swap" });

type Filter = "semua" | "dipinjam" | "terlambat" | "dikembalikan";

const fmt = (d: unknown) => {
  const s = String(d).slice(0, 10);
  const dt = new Date(s + "T00:00:00");
  if (isNaN(dt.getTime())) return s;
  return dt.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};
const daysLate = (due: unknown, now: string) => {
  const a = new Date(now + "T00:00:00").getTime();
  const b = new Date(String(due).slice(0, 10) + "T00:00:00").getTime();
  return Math.floor((a - b) / 86400000);
};

function Cover({
  src,
  title,
  className,
}: {
  src?: string;
  title: string;
  className: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`${className} rounded bg-stone-200`} aria-hidden="true" />
    );
  }
  return (
    <img
      src={src}
      alt={`Sampul ${title}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} rounded object-cover shadow-sm`}
    />
  );
}

export default function Home() {
  const [now, setNow] = useState("");
  const [books, setBooks] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);
  const [memberId, setMemberId] = useState("");
  const [bookId, setBookId] = useState("");
  const [jatuhTempo, setJatuhTempo] = useState("");
  const [loading, setLoading] = useState(false);
  const [returningId, setReturningId] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>("semua");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const notify = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchData = async () => {
    const res = await fetch("/api/loans");
    const data = await res.json();

    if (data.books) {
      setBooks(data.books);
      if (!bookId && data.books.length > 0) {
        setBookId(String(data.books[0].id));
      }
    }
    if (data.members) {
      setMembers(data.members);
      if (!memberId && data.members.length > 0) {
        setMemberId(String(data.members[0].id));
      }
    }
    if (data.loans) {
      setLoans(data.loans);
    }
  };

  useEffect(() => {
    setNow(new Date().toLocaleDateString("en-CA"));
    fetchData();
  }, []);

  const handlePinjam = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const res = await fetch("/api/loans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        member_id: Number(memberId),
        book_id: Number(bookId),
        tanggal_jatuh_tempo: jatuhTempo,
      }),
    });

    if (res.ok) {
      setJatuhTempo("");
      await fetchData();
      notify("ok", "Peminjaman tersimpan.");
    } else {
      const err = await res.json();
      notify("err", err.error || "Peminjaman gagal disimpan. Coba lagi.");
    }

    setLoading(false);
  };

  const handleKembalikan = async (id: number, book_id: number) => {
    setReturningId(id);
    const res = await fetch("/api/loans", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, book_id }),
    });

    if (res.ok) {
      await fetchData();
      notify("ok", "Buku dikembalikan.");
    } else {
      const err = await res.json();
      notify("err", err.error || "Pengembalian gagal. Coba lagi.");
    }
    setReturningId(null);
  };

  const isLate = (l: any) =>
    l.status === "Dipinjam" &&
    !!now &&
    daysLate(l.tanggal_jatuh_tempo, now) > 0;

  const stats = useMemo(() => {
    const aktif = loans.filter((l) => l.status === "Dipinjam");
    return {
      judul: books.length,
      tersedia: books.reduce((n, b) => n + (Number(b.stok_tersedia) || 0), 0),
      aktif: aktif.length,
      terlambat: aktif.filter(isLate).length,
    };
  }, [books, loans, now]);

  const visibleLoans = useMemo(() => {
    const q = query.trim().toLowerCase();
    return loans.filter((l) => {
      if (filter === "dipinjam" && l.status !== "Dipinjam") return false;
      if (filter === "terlambat" && !isLate(l)) return false;
      if (filter === "dikembalikan" && l.status === "Dipinjam") return false;
      if (!q) return true;
      return [l.nama_anggota, l.no_anggota, l.judul_buku]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [loans, filter, query, now]);

  const selectedBook = books.find((b) => String(b.id) === bookId);
  const stokPct = selectedBook
    ? Math.max(
        0,
        Math.min(
          100,
          (selectedBook.stok_tersedia / (selectedBook.stok_total || 1)) * 100,
        ),
      )
    : 0;

  const tabs: { key: Filter; label: string }[] = [
    { key: "semua", label: "Semua" },
    { key: "dipinjam", label: "Sedang dipinjam" },
    { key: "terlambat", label: "Terlambat" },
    { key: "dikembalikan", label: "Sudah kembali" },
  ];

  const field =
    "w-full rounded-md border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 " +
    "focus:border-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-800/25";

  return (
    <main
      className={`${sans.className} min-h-screen bg-[#ECEFEA] text-stone-900`}
    >
      {toast && (
        <div
          role="status"
          className={`fixed right-4 top-4 z-50 max-w-sm rounded-md px-4 py-3 text-sm font-medium shadow-lg ${
            toast.type === "ok"
              ? "bg-teal-900 text-white"
              : "bg-red-800 text-white"
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="mx-auto max-w-6xl px-5 py-10 md:px-10 md:py-14">
        <header className="mb-10 max-w-2xl">
          <h1
            className={`${serif.className} text-4xl font-medium leading-tight tracking-tight md:text-5xl`}
          >
            Peminjaman Buku Perpustakaan
          </h1>
          <p className="mt-3 text-base text-stone-600">
            Catat buku yang dipinjam, pantau jatuh tempo, dan tandai saat buku
            kembali.
          </p>
        </header>

        {/* Ringkasan */}
        <dl className="mb-10 grid grid-cols-2 gap-x-8 gap-y-6 border-y border-stone-300 py-6 md:grid-cols-4">
          {[
            { label: "Judul buku", value: stats.judul },
            { label: "Eksemplar tersedia", value: stats.tersedia },
            { label: "Sedang dipinjam", value: stats.aktif },
            {
              label: "Terlambat",
              value: stats.terlambat,
              warn: stats.terlambat > 0,
            },
          ].map((s) => (
            <div key={s.label}>
              <dd
                className={`${serif.className} text-4xl font-medium ${
                  s.warn ? "text-red-800" : "text-stone-900"
                }`}
              >
                {s.value}
              </dd>
              <dt className="mt-1 text-sm text-stone-600">{s.label}</dt>
            </div>
          ))}
        </dl>

        <div className="grid gap-8 lg:grid-cols-[360px_1fr] lg:items-start">
          {/* Slip peminjaman */}
          <section className="lg:sticky lg:top-8">
            <form
              onSubmit={handlePinjam}
              className="rounded-lg border border-stone-300 bg-[#FBFBF8] p-6 shadow-[0_1px_0_rgba(0,0,0,0.04)]"
            >
              <h2 className={`${serif.className} mb-1 text-2xl font-medium`}>
                Slip peminjaman
              </h2>
              <p className="mb-6 border-b border-dashed border-stone-400 pb-5 text-sm text-stone-600">
                Pilih anggota dan buku, lalu tentukan tanggal buku harus
                kembali.
              </p>

              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="anggota"
                    className="mb-1.5 block text-sm font-medium"
                  >
                    Anggota
                  </label>
                  <select
                    id="anggota"
                    value={memberId}
                    onChange={(e) => setMemberId(e.target.value)}
                    required
                    className={field}
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.no_anggota} - {m.nama}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="buku"
                    className="mb-1.5 block text-sm font-medium"
                  >
                    Buku
                  </label>
                  <select
                    id="buku"
                    value={bookId}
                    onChange={(e) => setBookId(e.target.value)}
                    required
                    className={field}
                  >
                    {books.map((b) => (
                      <option
                        key={b.id}
                        value={b.id}
                        disabled={b.stok_tersedia <= 0}
                      >
                        {b.judul}
                        {b.stok_tersedia <= 0 ? " (habis)" : ""}
                      </option>
                    ))}
                  </select>
                  {selectedBook && (
                    <div className="mt-2.5">
                      {selectedBook.cover_url && (
                        <Cover
                          key={selectedBook.cover_url}
                          src={selectedBook.cover_url}
                          title={selectedBook.judul}
                          className="mb-3 h-44 w-auto"
                        />
                      )}
                      <div className="h-1.5 overflow-hidden rounded-full bg-stone-200">
                        <div
                          className={`h-full rounded-full ${
                            stokPct > 30 ? "bg-teal-800" : "bg-amber-600"
                          }`}
                          style={{ width: `${stokPct}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-stone-600">
                        {selectedBook.stok_tersedia} dari{" "}
                        {selectedBook.stok_total} eksemplar tersedia
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="tempo"
                    className="mb-1.5 block text-sm font-medium"
                  >
                    Harus kembali pada
                  </label>
                  <input
                    id="tempo"
                    type="date"
                    min={now}
                    value={jatuhTempo}
                    onChange={(e) => setJatuhTempo(e.target.value)}
                    required
                    className={field}
                  />
                </div>

                <button
                  type="submit"
                  disabled={
                    loading || !selectedBook || selectedBook.stok_tersedia <= 0
                  }
                  className="w-full rounded-md bg-teal-900 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-800 focus:ring-offset-2 focus:ring-offset-[#FBFBF8] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? "Menyimpan..." : "Simpan peminjaman"}
                </button>
              </div>
            </form>
          </section>

          {/* Riwayat */}
          <section>
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <h2 className={`${serif.className} text-2xl font-medium`}>
                Riwayat peminjaman
              </h2>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari anggota atau judul buku"
                aria-label="Cari riwayat peminjaman"
                className={`${field} md:max-w-xs`}
              />
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setFilter(t.key)}
                  aria-pressed={filter === t.key}
                  className={`rounded-full border px-3.5 py-1.5 text-sm transition focus:outline-none focus:ring-2 focus:ring-teal-800/40 ${
                    filter === t.key
                      ? "border-teal-900 bg-teal-900 text-white"
                      : "border-stone-300 bg-transparent text-stone-700 hover:border-stone-500"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto rounded-lg border border-stone-300 bg-[#FBFBF8]">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-stone-300 bg-stone-100 text-stone-600">
                  <tr>
                    <th className="px-4 py-3 font-medium">Anggota</th>
                    <th className="px-4 py-3 font-medium">Buku</th>
                    <th className="px-4 py-3 font-medium">Dipinjam</th>
                    <th className="px-4 py-3 font-medium">Jatuh tempo</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {visibleLoans.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-12 text-center text-stone-500"
                      >
                        {loans.length === 0
                          ? "Belum ada peminjaman. Isi slip di samping untuk mencatat yang pertama."
                          : "Tidak ada peminjaman yang cocok dengan filter ini."}
                      </td>
                    </tr>
                  ) : (
                    visibleLoans.map((loan) => {
                      const late = isLate(loan);
                      const returned = loan.status !== "Dipinjam";
                      return (
                        <tr key={loan.id} className="align-top">
                          <td className="px-4 py-3.5">
                            <div className="font-medium">
                              {loan.nama_anggota}
                            </div>
                            <div className="text-xs text-stone-500">
                              {loan.no_anggota}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-start gap-3">
                              {loan.cover_url && (
                                <Cover
                                  key={loan.cover_url}
                                  src={loan.cover_url}
                                  title={loan.judul_buku}
                                  className="h-14 w-10 shrink-0"
                                />
                              )}
                              <span>{loan.judul_buku}</span>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-stone-700">
                            {fmt(loan.tanggal_pinjam)}
                          </td>
                          <td
                            className={`whitespace-nowrap px-4 py-3.5 ${
                              late
                                ? "font-medium text-red-800"
                                : "text-stone-700"
                            }`}
                          >
                            {fmt(loan.tanggal_jatuh_tempo)}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-block rounded border px-2 py-0.5 text-xs font-medium ${
                                late
                                  ? "border-red-800 text-red-800"
                                  : returned
                                    ? "border-teal-800 text-teal-800"
                                    : "border-amber-700 text-amber-800"
                              }`}
                            >
                              {late
                                ? `Terlambat ${daysLate(loan.tanggal_jatuh_tempo, now)} hari`
                                : returned
                                  ? loan.status
                                  : "Dipinjam"}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            {!returned && (
                              <button
                                onClick={() =>
                                  handleKembalikan(loan.id, loan.book_id)
                                }
                                disabled={returningId === loan.id}
                                className="rounded-md border border-stone-400 px-3 py-1.5 text-xs font-medium transition hover:border-teal-900 hover:bg-teal-900 hover:text-white focus:outline-none focus:ring-2 focus:ring-teal-800/40 disabled:opacity-50"
                              >
                                {returningId === loan.id
                                  ? "Memproses..."
                                  : "Tandai kembali"}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="mt-14 flex flex-col gap-1 border-t border-stone-300 pt-5 text-sm text-stone-600 sm:flex-row sm:justify-between">
          <span>Dibuat oleh Muhammad Syafiy Fakhri, NIM: 241011700648</span>
          <span>
            Tugas Individu Cloud Computing: Deploy Aplikasi Web di PaaS Vercel
          </span>
        </footer>
      </div>
    </main>
  );
}
