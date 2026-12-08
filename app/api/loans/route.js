import { NextResponse } from "next/server";
import pool from "@/lib/db";

// GET: Ambil daftar buku, anggota aktif, dan riwayat peminjaman (loans)
export async function GET() {
  try {
    const booksRes = await pool.query(
      "SELECT id, kode_buku, judul, penulis, cover_url, stok_total, stok_tersedia FROM books ORDER BY id ASC",
    );

    const membersRes = await pool.query(
      "SELECT id, no_anggota, nama, kontak, is_active FROM members WHERE is_active = true ORDER BY id ASC",
    );

    const loansRes = await pool.query(`
      SELECT
        l.id,
        l.member_id,
        l.book_id,
        l.tanggal_pinjam,
        l.tanggal_jatuh_tempo,
        l.tanggal_kembali,
        l.status,
        m.nama AS nama_anggota,
        m.no_anggota,
        b.judul AS judul_buku,
        b.kode_buku,
        b.cover_url
      FROM loans l
      JOIN members m ON l.member_id = m.id
      JOIN books b ON l.book_id = b.id
      ORDER BY l.id DESC
    `);

    return NextResponse.json({
      books: booksRes.rows,
      members: membersRes.rows,
      loans: loansRes.rows,
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST: Tambah peminjaman baru & kurangi stok_tersedia
export async function POST(request) {
  const client = await pool.connect();
  try {
    const { member_id, book_id, tanggal_jatuh_tempo } = await request.json();

    if (!member_id || !book_id || !tanggal_jatuh_tempo) {
      return NextResponse.json(
        { error: "Anggota, buku, dan tanggal jatuh tempo wajib diisi" },
        { status: 400 },
      );
    }

    await client.query("BEGIN");

    const bookCheck = await client.query(
      "SELECT stok_tersedia FROM books WHERE id = $1 FOR UPDATE",
      [book_id],
    );

    if (bookCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Buku tidak ditemukan" },
        { status: 404 },
      );
    }

    if (bookCheck.rows[0].stok_tersedia <= 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Stok buku sedang habis" },
        { status: 400 },
      );
    }

    await client.query(
      `INSERT INTO loans (member_id, book_id, tanggal_pinjam, tanggal_jatuh_tempo, status)
       VALUES ($1, $2, CURRENT_DATE, $3, 'Dipinjam')`,
      [member_id, book_id, tanggal_jatuh_tempo],
    );

    await client.query(
      "UPDATE books SET stok_tersedia = stok_tersedia - 1 WHERE id = $1",
      [book_id],
    );

    await client.query("COMMIT");

    return NextResponse.json({ message: "Peminjaman berhasil dicatat" });
  } catch (error) {
    await client.query("ROLLBACK");
    return NextResponse.json({ error: error.message }, { status: 500 });
  } finally {
    client.release();
  }
}

// PATCH: Kembalikan buku, isi tanggal_kembali, & tambah stok_tersedia
export async function PATCH(request) {
  const client = await pool.connect();
  try {
    const { id, book_id } = await request.json();

    if (!id || !book_id) {
      return NextResponse.json(
        { error: "ID peminjaman dan buku wajib ada" },
        { status: 400 },
      );
    }

    await client.query("BEGIN");

    const updated = await client.query(
      `UPDATE loans
       SET status = 'Dikembalikan', tanggal_kembali = CURRENT_DATE
       WHERE id = $1 AND status = 'Dipinjam'
       RETURNING id`,
      [id],
    );

    if (updated.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Data peminjaman tidak ditemukan atau sudah dikembalikan" },
        { status: 400 },
      );
    }

    await client.query(
      "UPDATE books SET stok_tersedia = LEAST(stok_total, stok_tersedia + 1) WHERE id = $1",
      [book_id],
    );

    await client.query("COMMIT");

    return NextResponse.json({ message: "Buku berhasil dikembalikan" });
  } catch (error) {
    await client.query("ROLLBACK");
    return NextResponse.json({ error: error.message }, { status: 500 });
  } finally {
    client.release();
  }
}
