import { describe, expect, it } from 'vitest';
import { MockClock } from '../clock/mock-clock.js';
import { IRQ } from '../irq.js';
import { RP2040 } from '../rp2040.js';
import { bit } from '../utils/bit.js';

const PADS_BANK0_GPIO8 = 0x4001c024;
const INTR1 = 0x400140f4;
const PROC0_INTE1 = 0x40014104;
const PROC0_INTF1 = 0x40014114;
const PROC0_INTF3 = 0x4001411c;
const PROC0_INTS1 = 0x40014124;
const PROC0_INTS3 = 0x4001412c;

const INPUT_ENABLE = bit(6);
const GPIO8_LEVEL_LOW = bit(0);
const GPIO8_EDGE_LOW = bit(2);
const GPIO8_EDGE_HIGH = bit(3);
const GPIO29_EDGE_HIGH = bit(23);

describe('IO_BANK0', () => {
  it('should latch masked GPIO edges and acknowledge them independently', () => {
    const cpu = new RP2040(new MockClock());
    cpu.writeUint32(PADS_BANK0_GPIO8, INPUT_ENABLE);
    cpu.writeUint32(INTR1, GPIO8_EDGE_LOW | GPIO8_EDGE_HIGH);

    cpu.gpio[8].setInputValue(true);
    cpu.gpio[8].setInputValue(false);
    expect(cpu.readUint32(INTR1)).toEqual(GPIO8_LEVEL_LOW | GPIO8_EDGE_LOW | GPIO8_EDGE_HIGH);
    expect(cpu.readUint32(PROC0_INTS1)).toEqual(0);

    cpu.writeUint32(PROC0_INTE1, GPIO8_EDGE_HIGH);
    expect(cpu.readUint32(PROC0_INTS1)).toEqual(GPIO8_EDGE_HIGH);
    expect(cpu.core.pendingInterrupts & bit(IRQ.IO_BANK0)).toEqual(bit(IRQ.IO_BANK0));

    cpu.writeUint32(INTR1, GPIO8_EDGE_HIGH);
    expect(cpu.readUint32(INTR1)).toEqual(GPIO8_LEVEL_LOW | GPIO8_EDGE_LOW);
    expect(cpu.readUint32(PROC0_INTS1)).toEqual(0);
    expect(cpu.core.pendingInterrupts & bit(IRQ.IO_BANK0)).toEqual(0);
  });

  it('should keep the bank interrupt asserted until the last forced GPIO is released', () => {
    const cpu = new RP2040(new MockClock());
    cpu.writeUint32(PROC0_INTF3, GPIO29_EDGE_HIGH);
    expect(cpu.readUint32(PROC0_INTS3)).toEqual(GPIO29_EDGE_HIGH);
    expect(cpu.core.pendingInterrupts & bit(IRQ.IO_BANK0)).toEqual(bit(IRQ.IO_BANK0));

    cpu.writeUint32(PROC0_INTF1, GPIO8_EDGE_HIGH);
    cpu.writeUint32(PROC0_INTF3, 0);
    expect(cpu.readUint32(PROC0_INTS3)).toEqual(0);
    expect(cpu.readUint32(PROC0_INTS1)).toEqual(GPIO8_EDGE_HIGH);
    expect(cpu.core.pendingInterrupts & bit(IRQ.IO_BANK0)).toEqual(bit(IRQ.IO_BANK0));

    cpu.writeUint32(PROC0_INTF1, 0);
    expect(cpu.core.pendingInterrupts & bit(IRQ.IO_BANK0)).toEqual(0);
  });
});
