# Risale-i Nur page counts

**Superseded 2026-12-21.** The app now uses Aminat's own counts (15 books, 5,928 pages, her order:
İşârât 231, Sözler 792, Barla 384, Mektûbât 524, Kastamonu 268, Lem‘alar 450, Mesnevî-i Nûriye 272,
Emirdağ 1 288, İman ve Küfür 268, Emirdağ 2 247, Âsâ-yı Mûsâ 256, Tarihçe-i Hayât 741, Şuâlar 764,
Sikke-i Tasdîk-i Gaybî 271, Muhâkemât 172). She said the reader's counts below are "quite not right"
for her books. Each person can reorder the books and mark ones already read in Profile → My readings.
The table below is kept as the record of the risaleoku.com reader's numbers.

Source: risaleoku.com web reader, shelf "Large-format works (2018)" (Rnk Neşriyat - Türkçe), read
2026-12-09. Each count is the book's **last numbered page**, the `/N` the reader shows in its
footer next to the current page ("p. 4/254"). The reader numbers every book from p. 4 (the title
page); Muhâkemât starts at p. 5. There is no p. 1–3.

Book URL pattern: `https://risaleoku.com/#reader/<id>`. Reload the page after changing the id.

| # | Book (`RISALE_BOOKS` order) | Last page | Reader id |
|---|---|---|---|
| 0 | Kastamonu Lâhikası | 254 | `rnk_kastamonu_2018` |
| 1 | Sözler | 862 | `rnk_sozler_2018` |
| 2 | Barla Lâhikası | 397 | `rnk_barla_2018` |
| 3 | İşârât-ül İ‘câz | 324 | `rnk_isarat_2018` |
| 4 | Mektûbât | 575 | `rnk_mektubat_2018` |
| 5 | Emirdağ Lâhikası 1 | 302 | `rnk_emirdag1_2018` |
| 6 | Lem‘alar | 498 | `rnk_lemalar_2018` |
| 7 | İman ve Küfür Muvazeneleri | 208 | `rnk_imankufur_2018` |
| 8 | Şuâlar | 653 | `rnk_sualar_2018` |
| 9 | Emirdağ Lâhikası 2 | 257 | `rnk_emirdag2_2018` |
| 10 | Tarihçe-i Hayât | 719 | `rnk_tarihce_2018` |
| 11 | Sikke-i Tasdîk-i Gaybî | 269 | `rnk_sikke_2018` |
| 12 | Muhâkemât | 143 | `rnk_muhakemat_2018` |
| | **Total** | **5,461** | |

The old numbers in the app were wrong for all 13 books (they added up to 5,400). Kastamonu
Lâhikası was 268; the reader ends at p. 254 (the last page, 254, ends with "Said Nursî * * *").

## Cross-check with the reader's own plan wizard

The Plans page (`https://risaleoku.com/#plans`, "Create reading plan", shelf "Large-format works
(2018)", the same 13 books, Mesnevî-i Nûriye and Âsâ-yı Mûsâ unticked) shows **Total pages 5,408**.
Its total counts from the starting page to the last page, so each book is `last page − first page`:
5,461 − 12 × 4 − 5 = 5,408. This matches exactly. Two single-book checks agree: Kastamonu alone
from p. 4 is 250 (254 − 4), and from p. 14 it is 240 (254 − 14).

## Why her plan says 5,228 and not 5,461 or 5,408

Facts:
- Sum of last pages is 5,461. The plan wizard's total for the same 13 books from the first page is
  5,408. Her saved plan "Risalem II" shows 5,228, which is 180 less.
- The plan total shrinks with the starting page (the p. 14 test above).

Interpretation (not confirmed, her plan is behind her sign-in and was not opened): 5,228 is the
total counted from where she started or is now, not from the first page. 5,408 − 180 would be a
start at Kastamonu p. 184. Her saved position in the app is p. 181. To confirm: open "Risalem II"
on risaleoku.com and look at its "Starting point" (and whether the total is "remaining").

## Not done here

- The 4 front pages: positions in the app start a book at page 0, the reader at page 4. So the app
  counts about 4 pages per book that the reader does not have. Not changed (counts only).
- Mesnevî-i Nûriye and Âsâ-yı Mûsâ are not in the plan and not in `RISALE_BOOKS`, so not read.
