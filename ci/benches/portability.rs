use divan::black_box;
use priory_portability::{decode, square_cells};

const COUNT: usize = 4096;

fn main() {
    divan::main();
}

#[divan::bench]
fn decode_rows(bencher: divan::Bencher) {
    let rows: [_; COUNT] = core::array::from_fn(|i| {
        let id = (1_u64 << 32) + i as u64;
        (id.to_le_bytes(), (i as f32 - 2048.0).to_le_bytes())
    });
    let run = || {
        let mut ids = 0_u64;
        let mut weights = 0.0_f32;
        for &(row, weight) in black_box(&rows) {
            let (id, value) = decode(row, weight);
            ids += id;
            weights += value;
        }
        (ids, weights)
    };
    assert_eq!(run(), ((4096_u64 << 32) + 4095 * 2048, -2048.0));
    bencher.bench_local(run);
}

#[divan::bench]
fn checked_shapes(bencher: divan::Bencher) {
    let sides: [_; COUNT] = core::array::from_fn(|i| (i as u32 + 1).to_le_bytes());
    let run = || {
        black_box(&sides)
            .iter()
            .map(|&side| square_cells(side).unwrap() as u64)
            .sum::<u64>()
    };
    assert_eq!(run(), 4096_u64 * 4097 * 8193 / 6);
    bencher.bench_local(run);
}
