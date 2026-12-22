//! CI fixture only: no Priory API, model format, allocator or operating system.
#![no_std]
#![cfg_attr(miri, no_main)]

// A synthetic input with a row ID above u32::MAX, an f32 weight and two
// dimensions whose product is exactly one past a 32-bit address space.
const ROW: [u8; 8] = [0x78, 0x56, 0x34, 0x12, 1, 0, 0, 0];
const WEIGHT: [u8; 4] = [0, 0, 0xa0, 0xbf];
const EXTENT: [u8; 4] = [0, 0, 1, 0];

pub fn decode(row: [u8; 8], weight: [u8; 4]) -> (u64, f32) {
    (u64::from_le_bytes(row), f32::from_le_bytes(weight))
}

pub fn square_cells(extent: [u8; 4]) -> Option<usize> {
    let side = u32::from_le_bytes(extent) as usize;
    side.checked_mul(side)
}

pub fn portable_values() -> bool {
    decode(ROW, WEIGHT) == (0x1_1234_5678, -1.25)
}

pub fn checked_shape() -> bool {
    let cells = square_cells(EXTENT);
    #[cfg(target_pointer_width = "32")]
    return cells.is_none();
    #[cfg(target_pointer_width = "64")]
    return cells == Some(4_294_967_296);
}

#[cfg(test)]
#[test]
fn preserves_wide_ids_and_signed_weights() {
    assert!(portable_values());
}

#[cfg(test)]
#[test]
fn shape_overflow_does_not_wrap() {
    assert!(checked_shape());
}

// Miri's freestanding entry point needs neither libtest nor a target linker.
#[cfg(miri)]
#[unsafe(no_mangle)]
fn miri_start(_: isize, _: *const *const u8) -> isize {
    if !portable_values() {
        return 1;
    }
    if !checked_shape() {
        return 2;
    }
    0
}

#[cfg(miri)]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    unsafe extern "C" {
        fn abort() -> !;
    }
    // SAFETY: the interpreter's abort shim has no preconditions.
    unsafe { abort() }
}
