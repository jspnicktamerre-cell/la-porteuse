(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __typeError = (msg) => {
    throw TypeError(msg);
  };
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __esm = (fn, res) => function __init() {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  };
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };
  var __export = (target2, all) => {
    for (var name in all)
      __defProp(target2, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target2) => (target2 = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target2, "default", { value: mod, enumerable: true }) : target2,
    mod
  ));
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
  var __accessCheck = (obj, member, msg) => member.has(obj) || __typeError("Cannot " + msg);
  var __privateGet = (obj, member, getter) => (__accessCheck(obj, member, "read from private field"), getter ? getter.call(obj) : member.get(obj));
  var __privateAdd = (obj, member, value) => member.has(obj) ? __typeError("Cannot add the same private member more than once") : member instanceof WeakSet ? member.add(obj) : member.set(obj, value);
  var __privateSet = (obj, member, value, setter) => (__accessCheck(obj, member, "write to private field"), setter ? setter.call(obj, value) : member.set(obj, value), value);
  var __privateMethod = (obj, member, method) => (__accessCheck(obj, member, "access private method"), method);

  // node_modules/@colyseus/sdk/build/legacy.mjs
  var init_legacy = __esm({
    "node_modules/@colyseus/sdk/build/legacy.mjs"() {
      if (!ArrayBuffer.isView) {
        ArrayBuffer.isView = (a) => {
          return a !== null && typeof a === "object" && a.buffer instanceof ArrayBuffer;
        };
      }
      if (typeof globalThis === "undefined" && typeof window !== "undefined") {
        window["globalThis"] = window;
      }
      if (typeof FormData === "undefined") {
        globalThis["FormData"] = class {
        };
      }
    }
  });

  // node_modules/@colyseus/shared-types/build/Protocol.mjs
  var Protocol, ProtocolModifier, PROTOCOL_CODE_MASK, ResponseStatus, HandshakeSection, InputFlags, ErrorCode, CloseCode;
  var init_Protocol = __esm({
    "node_modules/@colyseus/shared-types/build/Protocol.mjs"() {
      Protocol = {
        // Room-related (10~19)
        JOIN_ROOM: 10,
        ERROR: 11,
        LEAVE_ROOM: 12,
        ROOM_DATA: 13,
        ROOM_STATE: 14,
        ROOM_STATE_PATCH: 15,
        ROOM_DATA_SCHEMA: 16,
        // DEPRECATED: schema instances via room.send()
        ROOM_DATA_BYTES: 17,
        PING: 18,
        // Input-related (19~20).
        ROOM_INPUT_RELIABLE: 19,
        // [byte, stamp?, ...InputEncoder.encode() bytes]       single input
        ROOM_INPUT_UNRELIABLE: 20,
        // [byte, len|input, len|input, ...]                    length-framed ring
        // Request/response (21~22)
        ROOM_REQUEST: 21,
        // [byte, requestId varint, type(str|num), msgpack payload]     client→server, expects a reply
        ROOM_RESPONSE: 22
        // [byte, requestId varint, status uint8, msgpack payload?]     server→client, reply to a request
      };
      ProtocolModifier = {
        /**
         * Server-time + per-recipient last-input-ack are prepended to the message
         * body.
         *
         * Layout when set (applied to {@link Protocol.ROOM_STATE} and
         * {@link Protocol.ROOM_STATE_PATCH}):
         *
         *     [code | TIMED][uint32 sNow LE][uint32 inputSeq LE][...body]
         *
         * - `sNow` is the server clock as ms since room start
         *   (`room.clock.elapsedTime` — NOT raw `performance.now()`; portable
         *   integer, wraps at u32 ≈ 49.7 days). Shared across all recipients of
         *   this tick.
         * - `inputSeq` is the seq value of the last input CONSUMED into the
         *   authoritative state from *this specific recipient* (`0` if the client
         *   never sent an input). Per-recipient — never another client's ack.
         *
         * Authoritative field semantics: the `TIMED_PREFIX_SIZE` doc in
         * `@colyseus/core` `serializer/SchemaSerializer.ts`.
         *
         * The client SDK uses these to estimate RTT, server time, and clock offset
         * (and to prune its reconciliation replay buffer) without any
         * application-level schema cooperation.
         *
         * Emitted whenever the Room called `defineInput()`. SDK clients that
         * understand the TIMED bit decode the prefix; older clients that don't
         * support it would fail to parse — Colyseus 0.18 introduces the feature
         * alongside the first SDK release that decodes it, so the protocol bump
         * is implicit in the version.
         *
         * Also set on either client→server input opcode
         * ({@link Protocol.ROOM_INPUT_RELIABLE} / {@link Protocol.ROOM_INPUT_UNRELIABLE})
         * when the Room's lag-comp attachments require a per-client stamp. The
         * handshake tells the client which timeline(s) to send via
         * {@link InputFlags.RENDER_TIME} / {@link InputFlags.RECKON_TIME}; the prefix
         * shape follows from which flags are set — and from the channel, because the
         * two have different delivery guarantees.
         *
         * RELIABLE carries ONE stamp for its single input, DELTA-CODED: each frame
         * ships the signed change from the previous stamp via the self-describing
         * number codec (≈ one fixed step per tick → ~1 byte vs a raw 4-byte u32; the
         * first frame / post-reset ships the absolute as a one-off larger delta). The
         * server reconstructs it against a per-client baseline both sides re-zero
         * together on (re)connect:
         *
         *   - RECKON_TIME only: `[varint Δreckon]`
         *   - RENDER_TIME only: `[varint Δrender]`
         *   - BOTH:             `[varint Δreckon][uint16 renderDelta]`
         *
         * UNRELIABLE carries a SELF-CONTAINED block, one stamp per ring slot, because
         * the packet holds `k` inputs sampled at `k` different instants and a running
         * baseline cannot survive loss or reordering:
         *
         *       [varint k][uint32 newest][varint Δ]×(k−1)
         *       [uint16 rdNewest][varint Δrd]×(k−1)        ← BOTH mode only
         *
         * `newest` is absolute, and each Δ walks one slot older
         * (`stamp[i] = stamp[i+1] − Δ`) — so a packet is readable on its own and an
         * input recovered redundantly from a later packet still arrives with its own
         * instant. Stamps pair positionally with the ring's oldest→newest slots.
         *
         * BOTH mode trails the `renderDelta` series in the same shape — one value per
         * slot, not one per packet — so each input keeps the interp buffer plus
         * one-way latency it was actually sampled with. Consecutive values differ by
         * ~0–1 ms, which the number codec encodes in one byte, so per-slot exactness
         * costs `k−1` bytes over a single shared value.
         *
         * The block is all-or-nothing: every slot is stamped, or the bit is not set.
         * A client's `allowRewind` gates the RELIABLE opcode only — here the block
         * ships whole, so excluding a slot would save nothing and would make its
         * neighbour's delta swing the full absolute value. Slots sampled before the
         * client's clock synced ship as `0`, the standard "unstamped, read live"
         * sentinel.
         *
         * reckonTime (ms since room start) = the client's serverNow estimate at
         * input-sample time — what its forward-RECKONED entities display at, stamped
         * directly so the server's rewind read is immune to the client's
         * RTT-estimation error. renderTime = the snapshot-timeline instant on screen
         * (what a LERPING client shows) = `reckonTime − renderDelta`
         * (≈ `renderDelay + rtt/2`). In the BOTH case the gap is shipped as a u16
         * `renderDelta` (bounded ≪ 65 s) rather than a second delta and the server
         * derives renderTime; single-timeline rooms ship the one timeline they use.
         * See {@link HandshakeSection.INPUT_OPTIONS} / {@link InputFlags}.
         */
        TIMED: 128,
        /**
         * The frame rode the transport's UNRELIABLE channel (a WebTransport datagram)
         * and may therefore be lost, duplicated, or reordered.
         *
         * Layout when set (applied to {@link Protocol.ROOM_STATE_PATCH}):
         *
         *     [code | UNRELIABLE][uint16 seq LE][...body]
         *
         * - `seq` is a room-wide counter incremented once per unreliable flush and
         *   shared by every recipient of that flush. It wraps at 65536, so freshness
         *   is a wrap-safe comparison — `(int16)(seq - lastApplied) > 0` — not `>`.
         *   The client drops any frame that isn't newer than the last one it applied;
         *   a reordered datagram would otherwise write a stale value that survives
         *   until the field changes again.
         *
         * Carries only fields marked `@unreliable` in the state schema. Those are
         * restricted to primitives, so every ADD/DELETE of a ref still travels the
         * reliable channel: a dropped frame costs a stale field value and can never
         * desync the ref graph.
         *
         * Never combined with {@link ProtocolModifier.TIMED}. The clock sample and the
         * input ack must arrive in order to be meaningful, so they stay exclusive to
         * the reliable patch — which already emits a per-tick heartbeat in rooms that
         * called `defineInput()`.
         */
        UNRELIABLE: 64
      };
      PROTOCOL_CODE_MASK = 31;
      ResponseStatus = {
        OK: 0,
        REJECTED: 1,
        ERROR: 2
      };
      HandshakeSection = {
        /**
         * Reflection bytes (`Reflection.encode`) for the Room's input schema —
         * present when the server called `defineInput()`. The SDK reconstructs a
         * constructor and uses it as the default for `conn.input()` calls that
         * don't pass an explicit `type`.
         */
        INPUT_REFLECTION: 1,
        /**
         * Input feature flags + optional values the client mirrors — present when the
         * Room called `defineInput()`. Layout:
         * `[flags uint8][tickRate varint?][patchRate varint?][subSteps varint?]`,
         * bits per {@link InputFlags}; trailing varints appear in flag-bit order
         * when set.
         */
        INPUT_OPTIONS: 2
      };
      InputFlags = {
        /** Client auto-stamps reliable inputs with the SNAPSHOT-timeline instant it
         *  was rendering (`renderTime`, ms since room start) for lag-compensated hit
         *  registration of `mode:"snapshot"` rewind targets. Prefix shape depends on
         *  whether {@link RECKON_TIME} is also set — see {@link ProtocolModifier.TIMED}. */
        RENDER_TIME: 1 << 0,
        /** A `[tickRate varint]` (Hz) follows — the server's fixed sim/input step
         *  rate. The client predicts at dt = 1/tickRate. */
        FIXED_TIMESTEP: 1 << 1,
        /** A `[patchRate varint]` (ms) follows — the server's state-patch interval =
         *  the reconcile/correction cadence. The client tunes smoothing to it. */
        PATCH_RATE: 1 << 2,
        /** A `[subSteps varint]` (count ≥ 2) follows — physics sub-steps per input
         *  tick. The simulation integrates `subSteps` engine steps of
         *  `(1/tickRate)/subSteps` per input, identically on both sides, so the
         *  physics rate is `tickRate * subSteps` while the input/network rate stays
         *  `tickRate`. Absent ⇒ 1 (input rate == physics rate). */
        SUB_STEPS: 1 << 3,
        /** Client auto-stamps reliable inputs with the RECKON-timeline instant
         *  (`reckonTime` = its serverNow estimate, ms since room start) for
         *  lag-compensated hit registration of `mode:"reckon"` rewind targets. The
         *  stamp is DELTA-CODED (signed varint vs the previous stamp): together with
         *  {@link RENDER_TIME} the input ships `[varint Δreckon][uint16 renderDelta]`;
         *  alone it ships `[varint Δreckon]`. See {@link ProtocolModifier.TIMED}. */
        RECKON_TIME: 1 << 4
      };
      ErrorCode = {
        MATCHMAKE_NO_HANDLER: 520,
        MATCHMAKE_INVALID_CRITERIA: 521,
        MATCHMAKE_INVALID_ROOM_ID: 522,
        MATCHMAKE_UNHANDLED: 523,
        // generic exception during onCreate/onJoin
        MATCHMAKE_EXPIRED: 524,
        // generic exception during onCreate/onJoin
        AUTH_FAILED: 525,
        APPLICATION_ERROR: 526,
        INVALID_PAYLOAD: 4217
      };
      CloseCode = {
        NORMAL_CLOSURE: 1e3,
        GOING_AWAY: 1001,
        NO_STATUS_RECEIVED: 1005,
        ABNORMAL_CLOSURE: 1006,
        CONSENTED: 4e3,
        SERVER_SHUTDOWN: 4001,
        WITH_ERROR: 4002,
        FAILED_TO_RECONNECT: 4003,
        MAY_TRY_RECONNECT: 4010
      };
    }
  });

  // node_modules/@colyseus/shared-types/build/index.mjs
  var init_build = __esm({
    "node_modules/@colyseus/shared-types/build/index.mjs"() {
      init_Protocol();
    }
  });

  // node_modules/@colyseus/sdk/build/errors/Errors.mjs
  var ServerError, AbortError, MatchMakeError;
  var init_Errors = __esm({
    "node_modules/@colyseus/sdk/build/errors/Errors.mjs"() {
      ServerError = class extends Error {
        constructor(code, message, opts) {
          super(message);
          __publicField(this, "code");
          __publicField(this, "headers");
          __publicField(this, "status");
          __publicField(this, "response");
          __publicField(this, "data");
          this.name = "ServerError";
          this.code = code;
          if (opts) {
            this.headers = opts.headers;
            this.status = opts.status;
            this.response = opts.response;
            this.data = opts.data;
          }
        }
      };
      AbortError = class extends Error {
        constructor(message) {
          super(message);
          this.name = "AbortError";
        }
      };
      MatchMakeError = class _MatchMakeError extends Error {
        constructor(message, code) {
          super(message);
          __publicField(this, "code");
          this.code = code;
          this.name = "MatchMakeError";
          Object.setPrototypeOf(this, _MatchMakeError.prototype);
        }
      };
    }
  });

  // node_modules/@colyseus/schema/build/index.mjs
  var build_exports = {};
  __export(build_exports, {
    $changes: () => $changes,
    $childType: () => $childType,
    $decoder: () => $decoder,
    $deleteByIndex: () => $deleteByIndex,
    $encoder: () => $encoder,
    $filter: () => $filter,
    $getByIndex: () => $getByIndex,
    $numFields: () => $numFields,
    $refId: () => $refId,
    $refTypeFieldIndexes: () => $refTypeFieldIndexes,
    $track: () => $track,
    $values: () => $values,
    ArraySchema: () => ArraySchema,
    Callbacks: () => Callbacks,
    ChangeTree: () => ChangeTree,
    CollectionSchema: () => CollectionSchema,
    Decoder: () => Decoder,
    Encoder: () => Encoder,
    FieldBuilder: () => FieldBuilder,
    MapSchema: () => MapSchema,
    Metadata: () => Metadata,
    OPERATION: () => OPERATION,
    Reflection: () => Reflection,
    ReflectionField: () => ReflectionField,
    ReflectionType: () => ReflectionType,
    Root: () => Root,
    Schema: () => Schema,
    SetSchema: () => SetSchema,
    StateCallbackStrategy: () => StateCallbackStrategy,
    StateView: () => StateView,
    StreamSchema: () => StreamSchema,
    TypeContext: () => TypeContext,
    createPool: () => createPool,
    decode: () => decode,
    decodeKeyValueOperation: () => decodeKeyValueOperation,
    decodeSchemaOperation: () => decodeSchemaOperation,
    defineCustomTypes: () => defineCustomTypes,
    defineTypes: () => defineTypes,
    deprecated: () => deprecated,
    dumpChanges: () => dumpChanges,
    encode: () => encode,
    encodeArray: () => encodeArray,
    encodeIndexedEntry: () => encodeIndexedEntry,
    encodeKeyValueOperation: () => encodeKeyValueOperation,
    encodeMapEntry: () => encodeMapEntry,
    encodeSchemaOperation: () => encodeSchemaOperation,
    entity: () => entity,
    fullStateOnly: () => fullStateOnly,
    getDecoderStateCallbacks: () => getDecoderStateCallbacks,
    getEncodeDescriptor: () => getEncodeDescriptor,
    getRawChangesCallback: () => getRawChangesCallback,
    isBuilder: () => isBuilder,
    patchOnly: () => patchOnly,
    registerType: () => registerType,
    schema: () => schema,
    t: () => t,
    type: () => type,
    unreliable: () => unreliable,
    view: () => view
  });
  function shadowMetadata(ctor) {
    Object.defineProperty(ctor, Symbol.metadata, {
      value: void 0,
      writable: true,
      configurable: true,
      enumerable: false
    });
  }
  function isLowSurrogate(c) {
    return c >= 56320 && c < 57344;
  }
  function utf8LengthFallback(str, _) {
    var c = 0, length = 0;
    for (var i = 0, l = str.length; i < l; i++) {
      c = str.charCodeAt(i);
      if (c < 128) {
        length += 1;
      } else if (c < 2048) {
        length += 2;
      } else if (c >= 55296 && c < 56320 && isLowSurrogate(str.charCodeAt(i + 1))) {
        i++;
        length += 4;
      } else {
        length += 3;
      }
    }
    return length;
  }
  function utf8Write(view2, str, it) {
    var c = 0;
    for (var i = 0, l = str.length; i < l; i++) {
      c = str.charCodeAt(i);
      if (c < 128) {
        view2[it.offset++] = c;
      } else if (c < 2048) {
        view2[it.offset] = 192 | c >> 6;
        view2[it.offset + 1] = 128 | c & 63;
        it.offset += 2;
      } else if (c >= 55296 && c < 56320 && isLowSurrogate(str.charCodeAt(i + 1))) {
        i++;
        c = 65536 + ((c & 1023) << 10 | str.charCodeAt(i) & 1023);
        view2[it.offset] = 240 | c >> 18;
        view2[it.offset + 1] = 128 | c >> 12 & 63;
        view2[it.offset + 2] = 128 | c >> 6 & 63;
        view2[it.offset + 3] = 128 | c & 63;
        it.offset += 4;
      } else {
        if (c >= 55296 && c < 57344) {
          c = 65533;
        }
        view2[it.offset] = 224 | c >> 12;
        view2[it.offset + 1] = 128 | c >> 6 & 63;
        view2[it.offset + 2] = 128 | c & 63;
        it.offset += 3;
      }
    }
  }
  function int8$1(bytes, value, it) {
    bytes[it.offset++] = value & 255;
  }
  function uint8$1(bytes, value, it) {
    bytes[it.offset++] = value & 255;
  }
  function int16$1(bytes, value, it) {
    bytes[it.offset++] = value & 255;
    bytes[it.offset++] = value >> 8 & 255;
  }
  function uint16$1(bytes, value, it) {
    bytes[it.offset++] = value & 255;
    bytes[it.offset++] = value >> 8 & 255;
  }
  function int32$1(bytes, value, it) {
    bytes[it.offset++] = value & 255;
    bytes[it.offset++] = value >> 8 & 255;
    bytes[it.offset++] = value >> 16 & 255;
    bytes[it.offset++] = value >> 24 & 255;
  }
  function uint32$1(bytes, value, it) {
    const b4 = value >> 24;
    const b3 = value >> 16;
    const b2 = value >> 8;
    const b1 = value;
    bytes[it.offset++] = b1 & 255;
    bytes[it.offset++] = b2 & 255;
    bytes[it.offset++] = b3 & 255;
    bytes[it.offset++] = b4 & 255;
  }
  function int64$1(bytes, value, it) {
    value = Math.trunc(value);
    const high = Math.floor(value / Math.pow(2, 32));
    const low = value >>> 0;
    uint32$1(bytes, low, it);
    uint32$1(bytes, high, it);
  }
  function uint64$1(bytes, value, it) {
    const high = value / Math.pow(2, 32) >> 0;
    const low = value >>> 0;
    uint32$1(bytes, low, it);
    uint32$1(bytes, high, it);
  }
  function bigint64$1(bytes, value, it) {
    _int64$1[0] = BigInt.asIntN(64, value);
    int32$1(bytes, _int32$1[0], it);
    int32$1(bytes, _int32$1[1], it);
  }
  function biguint64$1(bytes, value, it) {
    _int64$1[0] = BigInt.asIntN(64, value);
    int32$1(bytes, _int32$1[0], it);
    int32$1(bytes, _int32$1[1], it);
  }
  function float32$1(bytes, value, it) {
    _float32$1[0] = value;
    int32$1(bytes, _int32$1[0], it);
  }
  function float64$1(bytes, value, it) {
    _float64$1[0] = value;
    int32$1(bytes, _int32$1[0], it);
    int32$1(bytes, _int32$1[1], it);
  }
  function boolean$1(bytes, value, it) {
    bytes[it.offset++] = value ? 1 : 0;
  }
  function string$1(bytes, value, it) {
    if (!value) {
      value = "";
    }
    let length = utf8Length(value, "utf8");
    let size = 0;
    if (length < 32) {
      bytes[it.offset++] = length | 160;
      size = 1;
    } else if (length < 256) {
      bytes[it.offset++] = 217;
      bytes[it.offset++] = length;
      size = 2;
    } else if (length < 65536) {
      bytes[it.offset++] = 218;
      uint16$1(bytes, length, it);
      size = 3;
    } else if (length < 4294967296) {
      bytes[it.offset++] = 219;
      uint32$1(bytes, length, it);
      size = 5;
    } else {
      throw new Error("String too long");
    }
    utf8Write(bytes, value, it);
    return size + length;
  }
  function number$1(bytes, value, it) {
    if (isNaN(value)) {
      return number$1(bytes, 0, it);
    } else if (!isFinite(value)) {
      return number$1(bytes, value > 0 ? Number.MAX_SAFE_INTEGER : -Number.MAX_SAFE_INTEGER, it);
    } else if (value !== (value | 0)) {
      if (Math.abs(value) <= 34028235e31) {
        _float32$1[0] = value;
        if (Math.abs(Math.abs(_float32$1[0]) - Math.abs(value)) < 1e-4) {
          bytes[it.offset++] = 202;
          float32$1(bytes, value, it);
          return 5;
        }
      }
      bytes[it.offset++] = 203;
      float64$1(bytes, value, it);
      return 9;
    }
    if (value >= 0) {
      if (value < 128) {
        bytes[it.offset++] = value & 255;
        return 1;
      }
      if (value < 256) {
        bytes[it.offset++] = 204;
        bytes[it.offset++] = value & 255;
        return 2;
      }
      if (value < 65536) {
        bytes[it.offset++] = 205;
        uint16$1(bytes, value, it);
        return 3;
      }
      if (value < 4294967296) {
        bytes[it.offset++] = 206;
        uint32$1(bytes, value, it);
        return 5;
      }
      bytes[it.offset++] = 207;
      uint64$1(bytes, value, it);
      return 9;
    } else {
      if (value >= -32) {
        bytes[it.offset++] = 224 | value + 32;
        return 1;
      }
      if (value >= -128) {
        bytes[it.offset++] = 208;
        int8$1(bytes, value, it);
        return 2;
      }
      if (value >= -32768) {
        bytes[it.offset++] = 209;
        int16$1(bytes, value, it);
        return 3;
      }
      if (value >= -2147483648) {
        bytes[it.offset++] = 210;
        int32$1(bytes, value, it);
        return 5;
      }
      bytes[it.offset++] = 211;
      int64$1(bytes, value, it);
      return 9;
    }
  }
  function utf8Read(bytes, it, length) {
    if (length > bytes.length - it.offset) {
      length = bytes.length - it.offset;
    }
    var string2 = "", chr = 0;
    for (var i = it.offset, end = it.offset + length; i < end; i++) {
      var byte = bytes[i];
      if ((byte & 128) === 0) {
        string2 += String.fromCharCode(byte);
        continue;
      }
      if ((byte & 224) === 192 && i + 1 < end) {
        string2 += String.fromCharCode((byte & 31) << 6 | bytes[++i] & 63);
        continue;
      }
      if ((byte & 240) === 224 && i + 2 < end) {
        string2 += String.fromCharCode((byte & 15) << 12 | (bytes[++i] & 63) << 6 | (bytes[++i] & 63) << 0);
        continue;
      }
      if ((byte & 248) === 240 && i + 3 < end) {
        chr = (byte & 7) << 18 | (bytes[++i] & 63) << 12 | (bytes[++i] & 63) << 6 | (bytes[++i] & 63) << 0;
        if (chr >= 65536) {
          chr -= 65536;
          string2 += String.fromCharCode((chr >>> 10) + 55296, (chr & 1023) + 56320);
        } else {
          string2 += String.fromCharCode(chr);
        }
        continue;
      }
      break;
    }
    it.offset += length;
    return string2;
  }
  function int8(bytes, it) {
    return uint8(bytes, it) << 24 >> 24;
  }
  function uint8(bytes, it) {
    return bytes[it.offset++];
  }
  function int16(bytes, it) {
    return uint16(bytes, it) << 16 >> 16;
  }
  function uint16(bytes, it) {
    return bytes[it.offset++] | bytes[it.offset++] << 8;
  }
  function int32(bytes, it) {
    return bytes[it.offset++] | bytes[it.offset++] << 8 | bytes[it.offset++] << 16 | bytes[it.offset++] << 24;
  }
  function uint32(bytes, it) {
    return int32(bytes, it) >>> 0;
  }
  function float32(bytes, it) {
    _int32[0] = int32(bytes, it);
    return _float32[0];
  }
  function float64(bytes, it) {
    _int32[0] = int32(bytes, it);
    _int32[1] = int32(bytes, it);
    return _float64[0];
  }
  function int64(bytes, it) {
    const low = uint32(bytes, it);
    const high = int32(bytes, it) * Math.pow(2, 32);
    return high + low;
  }
  function uint64(bytes, it) {
    const low = uint32(bytes, it);
    const high = uint32(bytes, it) * Math.pow(2, 32);
    return high + low;
  }
  function bigint64(bytes, it) {
    _int32[0] = int32(bytes, it);
    _int32[1] = int32(bytes, it);
    return _int64[0];
  }
  function biguint64(bytes, it) {
    _int32[0] = int32(bytes, it);
    _int32[1] = int32(bytes, it);
    return _uint64[0];
  }
  function boolean(bytes, it) {
    return uint8(bytes, it) > 0;
  }
  function string(bytes, it) {
    const prefix = bytes[it.offset++];
    let length;
    if (prefix < 192) {
      length = prefix & 31;
    } else if (prefix === 217) {
      length = uint8(bytes, it);
    } else if (prefix === 218) {
      length = uint16(bytes, it);
    } else if (prefix === 219) {
      length = uint32(bytes, it);
    }
    return utf8Read(bytes, it, length);
  }
  function number(bytes, it) {
    const prefix = bytes[it.offset++];
    if (prefix < 128) {
      return prefix;
    } else if (prefix === 202) {
      return float32(bytes, it);
    } else if (prefix === 203) {
      return float64(bytes, it);
    } else if (prefix === 204) {
      return uint8(bytes, it);
    } else if (prefix === 205) {
      return uint16(bytes, it);
    } else if (prefix === 206) {
      return uint32(bytes, it);
    } else if (prefix === 207) {
      return uint64(bytes, it);
    } else if (prefix === 208) {
      return int8(bytes, it);
    } else if (prefix === 209) {
      return int16(bytes, it);
    } else if (prefix === 210) {
      return int32(bytes, it);
    } else if (prefix === 211) {
      return int64(bytes, it);
    } else if (prefix > 223) {
      return (255 - prefix + 1) * -1;
    }
  }
  function stringCheck(bytes, it) {
    const prefix = bytes[it.offset];
    return (
      // fixstr
      prefix < 192 && prefix > 160 || // str 8
      prefix === 217 || // str 16
      prefix === 218 || // str 32
      prefix === 219
    );
  }
  function registerType(identifier, definition) {
    if (definition.constructor) {
      if (Object.prototype.hasOwnProperty.call(definition, "constructor") && definition.constructor[Symbol.metadata] == null) {
        shadowMetadata(definition.constructor);
      }
      identifiers.set(definition.constructor, identifier);
      registeredTypes[identifier] = definition;
    }
    if (definition.encode) {
      encode[identifier] = definition.encode;
    }
    if (definition.decode) {
      decode[identifier] = definition.decode;
    }
  }
  function getType(identifier) {
    return registeredTypes[identifier];
  }
  function defineCustomTypes(types) {
    for (const identifier in types) {
      registerType(identifier, types[identifier]);
    }
    return (t2) => type(t2);
  }
  function createStreamableState() {
    return {
      pendingByView: /* @__PURE__ */ new Map(),
      sentByView: /* @__PURE__ */ new Map(),
      broadcastPending: /* @__PURE__ */ new Set(),
      sentBroadcast: /* @__PURE__ */ new Set(),
      broadcastDeletes: /* @__PURE__ */ new Set(),
      maxPerTick: 32
    };
  }
  function ensureStreamState(s) {
    return s._stream ?? (s._stream = createStreamableState());
  }
  function streamRouteAdd(s, root, index) {
    if (root.activeViews.size === 0) {
      ensureStreamState(s).broadcastPending.add(index);
    }
  }
  function streamRouteRemove(s, root, refId, index) {
    const st = s._stream;
    if (st === void 0)
      return true;
    let neverSent = false;
    if (st.broadcastPending.delete(index)) {
      neverSent = true;
    } else if (st.sentBroadcast.delete(index)) {
      st.broadcastDeletes.add(index);
    }
    root.forEachActiveView((view2) => {
      const pending = st.pendingByView.get(view2.id);
      if (pending?.has(index)) {
        pending.delete(index);
        neverSent = true;
        return;
      }
      const sent = st.sentByView.get(view2.id);
      if (sent?.has(index)) {
        sent.delete(index);
        let changes = view2.changes.get(refId);
        if (changes === void 0) {
          changes = /* @__PURE__ */ new Map();
          view2.changes.set(refId, changes);
        }
        changes.set(index, OPERATION.DELETE);
      }
    });
    return neverSent;
  }
  function streamRouteClear(s, root, refId) {
    const st = s._stream;
    if (st === void 0)
      return;
    st.broadcastPending.clear();
    for (const index of st.sentBroadcast)
      st.broadcastDeletes.add(index);
    st.sentBroadcast.clear();
    root.forEachActiveView((view2) => {
      st.pendingByView.get(view2.id)?.clear();
      const sent = st.sentByView.get(view2.id);
      if (sent !== void 0 && sent.size > 0) {
        let changes = view2.changes.get(refId);
        if (changes === void 0) {
          changes = /* @__PURE__ */ new Map();
          view2.changes.set(refId, changes);
        }
        for (const index of sent)
          changes.set(index, OPERATION.DELETE);
        sent.clear();
      }
    });
  }
  function streamHasViewBacklog(s, root) {
    const byView = s._stream?.pendingByView;
    if (byView === void 0)
      return false;
    for (const [viewId, pending] of byView) {
      if (pending.size > 0 && root.activeViews.get(viewId)?.deref() !== void 0)
        return true;
    }
    return false;
  }
  function streamHasBroadcastBacklog(s) {
    const st = s._stream;
    return st !== void 0 && (st.broadcastPending.size > 0 || st.broadcastDeletes.size > 0);
  }
  function streamEnqueueForView(s, viewId, index) {
    const st = ensureStreamState(s);
    let pending = st.pendingByView.get(viewId);
    if (pending === void 0) {
      pending = /* @__PURE__ */ new Set();
      st.pendingByView.set(viewId, pending);
    }
    pending.add(index);
  }
  function streamDequeueForView(s, viewId, refId, index, viewChanges) {
    const st = s._stream;
    if (st === void 0)
      return false;
    const pending = st.pendingByView.get(viewId);
    if (pending?.has(index)) {
      pending.delete(index);
      return false;
    }
    const sent = st.sentByView.get(viewId);
    if (sent?.has(index)) {
      sent.delete(index);
      let changes = viewChanges.get(refId);
      if (changes === void 0) {
        changes = /* @__PURE__ */ new Map();
        viewChanges.set(refId, changes);
      }
      changes.set(index, OPERATION.DELETE);
      return true;
    }
    return false;
  }
  function streamDropView(s, viewId) {
    const st = s._stream;
    if (st === void 0)
      return;
    st.pendingByView.delete(viewId);
    st.sentByView.delete(viewId);
    st.priorityByView?.delete(viewId);
  }
  function resolveQuantize(opts) {
    if (opts == null || typeof opts !== "object") {
      throw new Error("t.quantized(): options object with { min, max } is required.");
    }
    const { min, max } = opts;
    if (typeof min !== "number" || typeof max !== "number" || !(max > min) || !Number.isFinite(min) || !Number.isFinite(max)) {
      throw new Error(`t.quantized(): require finite min < max (got min=${min}, max=${max}).`);
    }
    const bits = opts.bits ?? 16;
    if (bits !== 8 && bits !== 16 && bits !== 32) {
      throw new Error(`t.quantized(): bits must be 8, 16 or 32 (got ${bits}).`);
    }
    const mode = opts.mode ?? "clamp";
    if (mode !== "clamp" && mode !== "wrap") {
      throw new Error(`t.quantized(): mode must be "clamp" or "wrap" (got ${JSON.stringify(mode)}).`);
    }
    const wrap = mode === "wrap";
    const steps = Math.pow(2, bits);
    return {
      min,
      max,
      bits,
      wrap,
      wire: WIRE_BY_BITS[bits],
      range: max - min,
      // wrapping spreads `2^bits` steps across [min,max) (top ≡ bottom); clamped
      // maps the endpoints onto `0` and `2^bits − 1` inclusive — one fewer on a
      // symmetric range so zero lands on a step too. Ports must match this rule.
      span: wrap ? steps : min === -max ? steps - 2 : steps - 1
    };
  }
  function isQuantizedType(type2) {
    return type2 !== null && typeof type2 === "object" && type2.quantized !== void 0;
  }
  function quantize(desc, value) {
    if (desc.wrap) {
      if (!Number.isFinite(value))
        return 0;
      const range = desc.range;
      let a = (value - desc.min) % range;
      if (a < 0)
        a += range;
      const steps = desc.span;
      return Math.floor(a / range * steps + 0.5) % steps;
    }
    if (value !== value)
      return 0;
    const v = value < desc.min ? desc.min : value > desc.max ? desc.max : value;
    return Math.floor((v - desc.min) / desc.range * desc.span + 0.5);
  }
  function dequantize(desc, q) {
    return desc.min + q / desc.span * desc.range;
  }
  function makeQuantizedEncoder(desc) {
    const writeWire = encode[desc.wire];
    return (bytes, value, it) => writeWire(bytes, quantize(desc, value), it);
  }
  function decodeQuantized(desc, bytes, it) {
    const readWire = decode[desc.wire];
    return dequantize(desc, readWire(bytes, it));
  }
  function resolveFieldType(type2) {
    const key = getCollectionKey(type2);
    return key ? { complexTypeKlass: registeredTypes[key], childType: type2[key] } : { complexTypeKlass: false, childType: type2 };
  }
  function getNormalizedType(type2, field) {
    const normalized = normalizeType(type2);
    const collection = getCollectionKey(normalized);
    const inner = collection && getCollectionKey(normalized[collection]);
    if (inner) {
      throw new Error(`${field ? `${field}: ` : ""}@colyseus/schema: nested collections are not supported ("${collection}" of "${inner}"). Collections can only hold primitive types or Schema classes, wrap the inner ${inner} in a Schema class.`);
    }
    return normalized;
  }
  function getCollectionKey(type2) {
    return typeof type2 === "object" && type2 !== null ? Object.keys(type2).find((k) => registeredTypes[k] !== void 0) : void 0;
  }
  function normalizeType(type2) {
    if (typeof type2 !== "object" || type2 === null) {
      return type2;
    }
    if (Array.isArray(type2)) {
      return { array: normalizeType(type2[0]) };
    }
    const enumType = getEnumType(type2);
    if (enumType) {
      return enumType;
    }
    if (isQuantizedType(type2)) {
      return typeof type2.quantized.wire === "string" ? type2 : { quantized: resolveQuantize(type2.quantized) };
    }
    if (type2.type !== void 0) {
      return normalizeType(type2.type);
    }
    const collectionType = getCollectionKey(type2);
    if (collectionType) {
      type2[collectionType] = normalizeType(type2[collectionType]);
    }
    return type2;
  }
  function getEnumType(e) {
    const keys = Object.keys(e);
    const numericKeys = keys.filter((k) => /\d+/.test(k));
    if (numericKeys.length > 0 && numericKeys.length === keys.length / 2 && e[e[numericKeys[0]]] == numericKeys[0]) {
      return "number";
    }
    if (keys.length > 0 && keys.every((k) => e[k] === k)) {
      return "string";
    }
  }
  function pushIndexList(metadata, key, index) {
    if (!metadata[key]) {
      Object.defineProperty(metadata, key, {
        value: [],
        enumerable: false,
        configurable: true,
        writable: true
      });
    }
    metadata[key].push(index);
  }
  function popcount32(n) {
    n = n - (n >>> 1 & 1431655765);
    n = (n & 858993459) + (n >>> 2 & 858993459);
    return (n + (n >>> 4) & 252645135) * 16843009 >>> 24;
  }
  function indexesToBitmask(indexes) {
    if (indexes === void 0)
      return 0;
    let bm = 0;
    for (let i = 0, len = indexes.length; i < len; i++) {
      const idx = indexes[i];
      if (idx < 32)
        bm |= 1 << idx;
    }
    return bm;
  }
  function buildFieldArrays(metadata) {
    const names = [];
    const types = [];
    const tags = [];
    const encoders = [];
    const numFields = metadata?.[$numFields];
    if (numFields === void 0)
      return { names, types, tags, encoders };
    const srcEncoders = metadata[$encoders];
    for (let i = 0; i <= numFields; i++) {
      const field = metadata[i];
      if (field === void 0) {
        names[i] = void 0;
        types[i] = void 0;
        tags[i] = void 0;
        encoders[i] = void 0;
        continue;
      }
      names[i] = field.name;
      types[i] = field.type;
      tags[i] = field.tag;
      encoders[i] = srcEncoders?.[i];
    }
    return { names, types, tags, encoders };
  }
  function viewInheritFields(metadata) {
    const refIndexes = metadata?.[$refTypeFieldIndexes];
    if (refIndexes === void 0)
      return void 0;
    let out;
    for (const i of refIndexes) {
      const field = metadata[i];
      if (field.tag !== void 0 || Metadata.hasStreamAtIndex(metadata, i))
        continue;
      if (typeof resolveFieldType(field.type).childType === "string")
        (out ?? (out = [])).push(i);
    }
    return out;
  }
  function getEncodeDescriptor(ref) {
    const ctor = ref.constructor;
    if (Object.prototype.hasOwnProperty.call(ctor, $encodeDescriptor)) {
      return ctor[$encodeDescriptor];
    }
    const metadata = ctor[Symbol.metadata];
    const isSchema = Metadata.isValidInstance(ref);
    const hasAnyView = (metadata?.[$viewFieldIndexes]?.length ?? 0) > 0;
    const arrays = buildFieldArrays(metadata);
    const filter = isSchema && !hasAnyView ? void 0 : ctor[$filter];
    const desc = {
      encoder: ctor[$encoder],
      filter,
      metadata,
      isSchema,
      filterBitmask: isSchema ? indexesToBitmask(metadata?.[$viewFieldIndexes]) : 0,
      hasAnyFullStateOnly: (metadata?.[$fullStateOnlyFieldIndexes]?.length ?? 0) > 0,
      hasAnyUnreliable: (metadata?.[$unreliableFieldIndexes]?.length ?? 0) > 0,
      hasAnyStream: (metadata?.[$streamFieldIndexes]?.length ?? 0) > 0,
      hasAnyView,
      hasViewRef: metadata?.[$refTypeFieldIndexes]?.some((i) => metadata[i].tag !== void 0) ?? false,
      fullStateOnlyBitmask: indexesToBitmask(metadata?.[$fullStateOnlyFieldIndexes]),
      unreliableBitmask: indexesToBitmask(metadata?.[$unreliableFieldIndexes]),
      streamBitmask: indexesToBitmask(metadata?.[$streamFieldIndexes]),
      names: arrays.names,
      types: arrays.types,
      tags: arrays.tags,
      encoders: arrays.encoders,
      viewInheritFields: viewInheritFields(metadata),
      accessorsChecked: !isSchema
      // collections have no accessors
    };
    Object.defineProperty(ctor, $encodeDescriptor, {
      value: desc,
      enumerable: false,
      writable: true,
      configurable: true
    });
    return desc;
  }
  function addParent(tree, parent, index) {
    if (tree.parentRef) {
      if (tree.parentRef[$changes] === parent[$changes]) {
        tree._parentIndex = index;
        return true;
      }
      if (hasParent(tree, (p, _) => p[$changes] === parent[$changes])) {
        tree._parentIndex = index;
        return true;
      }
    }
    if (tree.parentRef === void 0) {
      tree.parentRef = parent;
      tree._parentIndex = index;
    } else {
      tree.extraParents = {
        ref: tree.parentRef,
        index: tree._parentIndex,
        next: tree.extraParents
      };
      tree.parentRef = parent;
      tree._parentIndex = index;
    }
    return false;
  }
  function setParentIndex(tree, parent, index) {
    if (tree.extraParents === void 0) {
      tree._parentIndex = index;
      return;
    }
    if (tree.parentRef[$changes] === parent[$changes]) {
      tree._parentIndex = index;
      return;
    }
    for (let entry = tree.extraParents; entry !== void 0; entry = entry.next) {
      if (entry.ref[$changes] === parent[$changes]) {
        entry.index = index;
        return;
      }
    }
  }
  function removeParent(tree, parent) {
    if (tree.parentRef && tree.parentRef[$changes] === parent[$changes]) {
      if (tree.extraParents) {
        tree.parentRef = tree.extraParents.ref;
        tree._parentIndex = tree.extraParents.index;
        tree.extraParents = tree.extraParents.next;
      } else {
        tree.parentRef = void 0;
        tree._parentIndex = void 0;
      }
      return true;
    }
    let current = tree.extraParents;
    let previous = null;
    while (current) {
      if (current.ref[$changes] === parent[$changes]) {
        if (previous) {
          previous.next = current.next;
        } else {
          tree.extraParents = current.next;
        }
        return true;
      }
      previous = current;
      current = current.next;
    }
    return tree.parentRef === void 0;
  }
  function findParent(tree, predicate) {
    if (tree.parentRef !== void 0 && predicate(tree.parentRef, tree._parentIndex)) {
      return { ref: tree.parentRef, index: tree._parentIndex };
    }
    for (let entry = tree.extraParents; entry !== void 0; entry = entry.next) {
      if (predicate(entry.ref, entry.index)) {
        return { ref: entry.ref, index: entry.index };
      }
    }
    return void 0;
  }
  function hasParent(tree, predicate) {
    if (tree.parentRef !== void 0 && predicate(tree.parentRef, tree._parentIndex)) {
      return true;
    }
    for (let entry = tree.extraParents; entry !== void 0; entry = entry.next) {
      if (predicate(entry.ref, entry.index)) {
        return true;
      }
    }
    return false;
  }
  function indexInParent(tree, parent) {
    if (tree.parentRef && tree.parentRef[$changes] === parent[$changes]) {
      return tree._parentIndex;
    }
    for (let entry = tree.extraParents; entry !== void 0; entry = entry.next) {
      if (entry.ref[$changes] === parent[$changes]) {
        return entry.index;
      }
    }
    return void 0;
  }
  function getAllParents(tree) {
    const parents = [];
    if (tree.parentRef) {
      parents.push({ ref: tree.parentRef, index: tree._parentIndex });
    }
    let current = tree.extraParents;
    while (current) {
      parents.push({ ref: current.ref, index: current.index });
      current = current.next;
    }
    return parents;
  }
  function isEdgeLive(tree, parentTree, index) {
    const target2 = parentTree.refTarget;
    if (parentTree.isArray) {
      const items = target2.items;
      const at = items[index];
      if (at !== void 0 && at[$changes] === tree)
        return true;
      for (let i = 0, len = items.length; i < len; i++) {
        const v = items[i];
        if (v !== void 0 && v[$changes] === tree)
          return true;
      }
      return false;
    }
    return parentTree.getValue(index)?.[$changes] === tree;
  }
  function forEachLive(tree, callback) {
    forEachLiveWithCtx(tree, callback, _invokeNoCtx$1);
  }
  function forEachLiveWithCtx(tree, ctx, cb) {
    const ref = tree.refTarget;
    if (ref[$childType] !== void 0) {
      if (tree.isPatchOnly)
        return;
      if (Array.isArray(ref.items)) {
        const items = ref.items;
        for (let i = 0, len = items.length; i < len; i++) {
          if (items[i] !== void 0)
            cb(ctx, i);
        }
      } else if (ref.journal !== void 0) {
        for (const [index, key] of ref.journal.keyByIndex) {
          if (ref.$items.has(key))
            cb(ctx, index);
        }
      } else if (ref.$items !== void 0) {
        for (const index of ref.$items.keys()) {
          cb(ctx, index);
        }
      }
    } else {
      const metadata = tree.metadata;
      if (!metadata)
        return;
      const numFields = metadata[$numFields] ?? -1;
      const skipIndexes = metadata[$fullSyncSkipIndexes];
      const names = tree.encDescriptor.names;
      for (let i = 0; i <= numFields; i++) {
        const name = names[i];
        if (name === void 0)
          continue;
        if (skipIndexes && skipIndexes.includes(i))
          continue;
        const value = ref[name];
        if (value !== void 0 && value !== null)
          cb(ctx, i);
      }
    }
  }
  function checkIsFiltered(tree, parent, parentIndex, _isNewChangeTree) {
    checkInheritedFlags(tree, parent, parentIndex);
    if (tree.isFullStateOnly)
      return;
    if (tree.has()) {
      tree.root?.enqueueChangeTree(tree);
    }
    if (tree.unreliableRecorder?.has()) {
      tree.root?.enqueueUnreliable(tree);
    }
    if (!tree.has() && !tree.unreliableRecorder?.has()) {
      tree.root?.enqueueChangeTree(tree);
    }
  }
  function checkInheritedFlags(tree, parent, parentIndex) {
    if (!parent) {
      return;
    }
    const parentChangeTree = parent[$changes];
    const parentIsCollection = !parentChangeTree._isSchema;
    let parentMetadata;
    if (parentIsCollection) {
      parent = parentChangeTree.parent;
      parentIndex = parentChangeTree.parentIndex;
      parentMetadata = parent?.[$changes].metadata;
    } else {
      parentMetadata = parentChangeTree.metadata;
    }
    const fieldBits = (parentMetadata?.[$patchOnlyFieldIndexes]?.includes(parentIndex) ? IS_PATCH_ONLY : 0) | (parentMetadata?.[$fullStateOnlyFieldIndexes]?.includes(parentIndex) ? IS_FULL_STATE_ONLY : 0);
    const inheritedBits = parentChangeTree.flags & INHERITABLE_FLAGS | fieldBits;
    const beforeFlags = tree.flags;
    tree.flags = beforeFlags | inheritedBits;
    const gainedBits = inheritedBits & ~beforeFlags;
    if (gainedBits & IS_FULL_STATE_ONLY) {
      tree.reset();
      tree.unreliableRecorder?.reset();
    }
    const types = tree.root?.types;
    if (!types?.hasFilters)
      return;
    const fieldHasViewTag = parentMetadata?.[$viewFieldIndexes]?.includes(parentIndex) ?? false;
    const fieldHasStream = parentMetadata?.[$streamFieldIndexes]?.includes(parentIndex) ?? false;
    const newFiltered = parentChangeTree.isFiltered || fieldHasViewTag || fieldHasStream;
    tree.isFiltered = newFiltered;
    if (fieldHasStream && !parentIsCollection) {
      tree.isStreamCollection = true;
      const state = ensureStreamState(tree.ref);
      if (state.priority === void 0) {
        const declared = Metadata.getStreamPriority(parentMetadata, parentIndex);
        if (declared !== void 0)
          state.priority = declared;
      }
      tree.root?.registerStream(tree.ref);
    }
    if (newFiltered) {
      const sharesEligible = _sharesEligible(tree);
      const inheritsViews = parentChangeTree.isFiltered && !fieldHasStream && (!fieldHasViewTag || parentIsCollection && parentMetadata[parentIndex].tag !== DEFAULT_VIEW_TAG);
      tree.isVisibilitySharedWithParent = inheritsViews && sharesEligible;
      if (inheritsViews && !sharesEligible)
        inheritVisibleViews(tree, parentChangeTree);
    }
  }
  function inheritVisibleViews(tree, from) {
    const src2 = from.visibleViews;
    if (src2 === void 0)
      return;
    const dst = tree.visibleViews;
    if (dst === void 0) {
      tree.visibleViews = src2.slice();
      return;
    }
    for (let i = 0; i < src2.length; i++)
      dst[i] |= src2[i];
  }
  function grantsVisibility(parent, child) {
    return parent.isFiltered || child.parent?.[$changes] === parent;
  }
  function orGrantableViews(tree, out, visited) {
    const vv = tree.visibleViews;
    if (vv !== void 0) {
      for (let s = 0; s < vv.length; s++)
        out[s] |= vv[s];
    }
    if (!tree.isVisibilitySharedWithParent || visited.indexOf(tree) !== -1)
      return;
    visited.push(tree);
    const parent = tree.parent?.[$changes];
    if (parent !== void 0)
      orGrantableViews(parent, out, visited);
    for (let e = tree.extraParents; e !== void 0; e = e.next) {
      const extra = e.ref[$changes];
      if (grantsVisibility(extra, tree))
        orGrantableViews(extra, out, visited);
    }
  }
  function drainFilterRefresh(root) {
    const list = root.pendingFilterRefresh;
    const wasFiltered = _wasFiltered;
    for (let i = 0; i < list.length; i++)
      wasFiltered[i] = list[i].isFiltered;
    for (let i = 0; i < list.length; i++) {
      const tree = list[i];
      if ((tree.flags & PENDING_FILTER_REFRESH) === 0)
        continue;
      refreshFilterState(tree);
    }
    for (let i = 0; i < list.length; i++) {
      const tree = list[i];
      if (tree.root === root && (tree.isFiltered || wasFiltered[i]))
        root.moveSubtreeToTail(tree);
    }
    list.length = 0;
  }
  function _sharesEligible(tree) {
    return tree._isSchema || typeof tree.refTarget[$childType] !== "string";
  }
  function refreshFilterState(tree) {
    tree.flags &= ~PENDING_FILTER_REFRESH;
    const root = tree.root;
    if (root === void 0 || tree.parentRef === void 0)
      return;
    const sharesEligible = _sharesEligible(tree);
    let bits = _edgeBits(tree, tree.parentRef, tree._parentIndex, sharesEligible);
    for (let e = tree.extraParents; e !== void 0 && bits !== EDGE_SATURATED; e = e.next) {
      bits |= _edgeBits(tree, e.ref, e.index, sharesEligible);
    }
    if (bits === 0)
      return;
    tree.isVisibilitySharedWithParent = (bits & EDGE_SHARES) !== 0;
    const newFiltered = (bits & EDGE_PUBLIC) === 0;
    if (newFiltered === tree.isFiltered)
      return;
    tree.isFiltered = newFiltered;
    if (!newFiltered && !tree.isFullStateOnly) {
      tree.forEachLiveWithCtx(tree, restageLiveCb);
      if (tree.has())
        root.enqueueChangeTree(tree);
      if (tree.unreliableRecorder?.has())
        root.enqueueUnreliable(tree);
    }
    tree.forEachChildWithCtx(tree, _cascadeRefreshCb);
  }
  function _edgeBits(tree, parentRef, index, sharesEligible) {
    const parentTree = parentRef[$changes];
    if (parentTree.root !== tree.root || !isEdgeLive(tree, parentTree, index))
      return 0;
    if (parentTree.flags & PENDING_FILTER_REFRESH)
      refreshFilterState(parentTree);
    let bits = EDGE_LIVE;
    if (parentTree._isSchema) {
      const marked = parentTree.encDescriptor.tags[index] !== void 0 || parentTree.isFieldStream(index);
      if (!marked) {
        if (!parentTree.isFiltered)
          bits |= EDGE_PUBLIC;
        else if (sharesEligible)
          bits |= EDGE_SHARES;
        else {
          orGrantableViews(parentTree, tree.visibleViews ?? (tree.visibleViews = []), _grantVisited);
          _grantVisited.length = 0;
        }
      }
    } else if (!parentTree.isFiltered) {
      bits |= EDGE_PUBLIC;
    } else if (sharesEligible && itemsShareVisibility(parentTree)) {
      bits |= EDGE_SHARES;
    }
    return bits;
  }
  function itemsShareVisibility(collection) {
    if (collection.isStreamCollection)
      return false;
    const gp = collection.parent?.[$changes];
    return !gp?._isSchema || gp.encDescriptor.tags[collection.parentIndex] !== DEFAULT_VIEW_TAG;
  }
  function propagateNewChildToSubscribers(parentTree, childIndex, childRef, root) {
    const subs = parentTree.subscribedViews;
    if (subs === void 0)
      return;
    const isStream = parentTree.isStreamCollection;
    const streamable = isStream ? parentTree.ref : void 0;
    const childTree = isStream ? void 0 : childRef[$changes];
    for (let slot = 0, n = subs.length; slot < n; slot++) {
      let bits = subs[slot];
      while (bits !== 0) {
        const bit = bits & -bits;
        bits ^= bit;
        const viewId = slot * 32 + (31 - Math.clz32(bit));
        const weakRef = root.activeViews.get(viewId);
        const view2 = weakRef?.deref();
        if (view2 === void 0) {
          subs[slot] &= ~bit;
          continue;
        }
        if (isStream) {
          streamEnqueueForView(streamable, viewId, childIndex);
        } else if (childTree !== void 0) {
          view2.grantVisible(childTree);
        }
      }
    }
  }
  function setRoot(tree, root) {
    tree.root = root;
    const isNewChangeTree = root.add(tree);
    checkIsFiltered(tree, tree.parent, tree.parentIndex);
    if (isNewChangeTree) {
      forEachChildWithCtx(tree, root, _setRootChildCb);
    }
  }
  function setParent(tree, parent, root, parentIndex) {
    const wasLinked = tree.addParent(parent, parentIndex);
    if (!root) {
      return wasLinked;
    }
    const isNewChangeTree = root.add(tree);
    if (root !== tree.root) {
      tree.root = root;
      checkIsFiltered(tree, parent, parentIndex);
    }
    const parentTree = parent?.[$changes];
    if (parentTree !== void 0 && parentTree.subscribedViews !== void 0 && // Collection check: `$childType` on the ref identifies Array/Map/
    // Set/Collection/Stream. Schema-field parents don't have it.
    parent[$childType] !== void 0) {
      propagateNewChildToSubscribers(parentTree, parentIndex, tree.ref, root);
    }
    if (isNewChangeTree) {
      forEachChildWithCtx(tree, tree, _setParentChildCb);
    }
    return wasLinked;
  }
  function forEachChild(tree, callback) {
    forEachChildWithCtx(tree, callback, _forEachChildTrampoline);
  }
  function _forEachChildTrampoline(cb, change, at) {
    cb(change, at);
  }
  function forEachChildWithCtx(tree, ctx, callback) {
    const ref = tree.refTarget;
    if (ref[$childType]) {
      if (typeof ref[$childType] !== "string") {
        const items = ref.items;
        if (items !== void 0) {
          for (let i = 0, len = items.length; i < len; i++) {
            const value = items[i];
            if (!value) {
              continue;
            }
            callback(ctx, value[$changes], i);
          }
        } else {
          const $items = ref.$items;
          const collectionIndexes = ref._collectionIndexes;
          for (const key of $items.keys()) {
            const value = $items.get(key);
            if (!value) {
              continue;
            }
            callback(ctx, value[$changes], collectionIndexes?.[key] ?? key);
          }
        }
      }
    } else {
      const metadata = tree.metadata;
      const indexes = metadata?.[$refTypeFieldIndexes];
      if (!indexes)
        return;
      const names = tree.encDescriptor.names;
      for (let i = 0, len = indexes.length; i < len; i++) {
        const index = indexes[i];
        const value = ref[names[index]];
        if (!value) {
          continue;
        }
        callback(ctx, value[$changes], index);
      }
    }
  }
  function _setRootChildCb(root, child, _index) {
    if (child.root !== root) {
      child.setRoot(root);
    } else {
      root.add(child);
    }
  }
  function _setParentChildCb(parent, child, index) {
    const root = parent.root;
    if (child.root === root) {
      root.add(child);
      root.moveNextToParent(child);
      return;
    }
    child.setParent(parent.ref, root, index);
  }
  function readInlineOpByte(low, high, index) {
    const shift = (index & 3) << 3;
    return index < 4 ? low >>> shift & 255 : high >>> shift & 255;
  }
  function createChangeTreeList() {
    return { next: void 0, tail: void 0, nextPosition: 0 };
  }
  function createUntrackedChangeTree(ref) {
    return new UntrackedChangeTree(ref);
  }
  function installUntrackedChangeTree(target2, publicRef = target2) {
    Object.defineProperty(target2, $changes, {
      value: createUntrackedChangeTree(publicRef),
      enumerable: false,
      writable: true
    });
  }
  function encodeValue(encoder, bytes, type2, value, operation, it, encoderFn) {
    if (encoderFn !== void 0) {
      encoderFn(bytes, value, it);
    } else if (typeof type2 === "string") {
      encode[type2]?.(bytes, value, it);
    } else if (type2[Symbol.metadata] != null) {
      encode.number(bytes, value[$refId], it);
      if ((operation & OPERATION.ADD) === OPERATION.ADD) {
        encoder.tryEncodeTypeId(bytes, type2, value.constructor, it);
      }
    } else {
      encode.number(bytes, value[$refId], it);
    }
  }
  function deletedArrayItem(ref, field) {
    return ref.replacedItems?.[field] ?? ref.tmpItems[field];
  }
  function hasEarlierCopy(ref, item, field) {
    const staged = ref.tmpItems.indexOf(item);
    if (staged !== -1 && staged < field) {
      return true;
    }
    const held = ref.replacedItems?.indexOf(item) ?? -1;
    return held !== -1 && held < field;
  }
  function resyncTouchEntry(decoder2, ref, operation, identity, previousValue, value, allChanges) {
    const visited = decoder2.resyncVisited;
    let set = visited.get(decoder2.currentRefId);
    if (set === void 0) {
      visited.set(decoder2.currentRefId, set = /* @__PURE__ */ new Set());
    }
    set.add(identity);
    if (previousValue !== void 0 && operation === OPERATION.ADD && previousValue !== value) {
      const previousRefId = previousValue[$refId];
      if (previousRefId !== void 0) {
        decoder2.root.removeRef(previousRefId);
        allChanges?.push({
          ref,
          refId: decoder2.currentRefId,
          op: OPERATION.DELETE,
          dynamicIndex: identity,
          value: void 0,
          previousValue
        });
      }
    }
  }
  function resyncMarkPresent(decoder2, refId) {
    const visited = decoder2.resyncVisited;
    if (!visited.has(refId)) {
      visited.set(refId, /* @__PURE__ */ new Set());
    }
  }
  function resyncSweep(decoder2, allChanges) {
    if (decoder2.resyncDamaged) {
      console.warn("@colyseus/schema: resync sweep skipped \u2014 parts of the payload could not be decoded. Stale entries may persist until the next resync.");
      return;
    }
    sweepSchema(decoder2, decoder2.state, /* @__PURE__ */ new Set(), allChanges);
  }
  function sweepSchema(decoder2, ref, seen, allChanges) {
    const refId = ref[$refId];
    if (refId === void 0 || seen.has(refId)) {
      return;
    }
    seen.add(refId);
    const metadata = ref.constructor[Symbol.metadata];
    const refIndexes = metadata?.[$refTypeFieldIndexes];
    if (refIndexes === void 0) {
      return;
    }
    const patchOnly2 = metadata[$patchOnlyFieldIndexes];
    for (let i = 0; i < refIndexes.length; i++) {
      const fieldIndex = refIndexes[i];
      if (patchOnly2 !== void 0 && patchOnly2.includes(fieldIndex)) {
        continue;
      }
      const field = metadata[fieldIndex];
      const value = ref[field.name];
      if (!value) {
        continue;
      }
      if (Schema.is(field.type)) {
        sweepSchema(decoder2, value, seen, allChanges);
      } else {
        sweepCollection(decoder2, value, seen, allChanges);
      }
    }
  }
  function sweepCollection(decoder2, coll, seen, allChanges) {
    const tgt = coll[$proxyTarget] ?? coll;
    const refId = tgt[$refId];
    if (refId === void 0 || seen.has(refId)) {
      return;
    }
    seen.add(refId);
    const visited = decoder2.resyncVisited.get(refId);
    if (visited === void 0) {
      return;
    }
    const $root = decoder2.root;
    tgt[$resyncPrune](visited, (value, identity) => {
      allChanges?.push({
        ref: coll,
        refId,
        op: OPERATION.DELETE,
        dynamicIndex: identity,
        value: void 0,
        previousValue: value
      });
      const childRefId = value?.[$refId];
      if (childRefId !== void 0) {
        $root.removeRef(childRefId);
      }
    }, (value) => {
      if (Schema.isSchema(value)) {
        sweepSchema(decoder2, value, seen, allChanges);
      }
    });
  }
  function decodeValue(decoder2, operation, ref, index, previousValue, type2, bytes, it, allChanges) {
    const $root = decoder2.root;
    let value;
    if ((operation & OPERATION.DELETE) === OPERATION.DELETE) {
      const previousRefId = previousValue?.[$refId];
      if (previousRefId !== void 0) {
        $root.removeRef(previousRefId);
      }
      if (operation !== OPERATION.DELETE_AND_ADD) {
        ref[$deleteByIndex](index);
      }
      value = void 0;
    }
    if (operation === OPERATION.DELETE) ;
    else if (typeof type2 === "string") {
      value = decode[type2](bytes, it);
    } else if (isQuantizedType(type2)) {
      value = decodeQuantized(type2.quantized, bytes, it);
    } else if (Schema.is(type2)) {
      const refId = decode.number(bytes, it);
      value = $root.refs.get(refId);
      if ((operation & OPERATION.ADD) === OPERATION.ADD) {
        const childType = decoder2.getInstanceType(bytes, it, type2);
        if (!value) {
          value = decoder2.createInstanceOfType(childType);
        }
        $root.addRef(refId, value, value !== previousValue || // increment ref count if value has changed
        operation === OPERATION.DELETE_AND_ADD && value === previousValue);
      }
    } else {
      const typeDef = getType(Object.keys(type2)[0]);
      const refId = decode.number(bytes, it);
      if (decoder2.resyncVisited !== null) {
        resyncMarkPresent(decoder2, refId);
      }
      const valueRef = $root.refs.has(refId) ? previousValue || $root.refs.get(refId) : typeDef.constructor.initializeForDecoder();
      value = valueRef.clone(true);
      value[$childType] = Object.values(type2)[0];
      if (previousValue) {
        let previousRefId = previousValue[$refId];
        if (previousRefId !== void 0 && refId !== previousRefId) {
          if ((operation & OPERATION.DELETE) !== OPERATION.DELETE) {
            $root.removeRef(previousRefId);
          }
          const entries = previousValue.entries();
          let iter;
          while ((iter = entries.next()) && !iter.done) {
            const [key, value2] = iter.value;
            if (typeof value2 === "object") {
              previousRefId = value2[$refId];
            }
            allChanges?.push({
              ref: previousValue,
              refId: previousRefId,
              op: OPERATION.DELETE,
              field: key,
              value: void 0,
              previousValue: value2
            });
          }
        }
      }
      $root.addRef(refId, value, valueRef !== previousValue || operation === OPERATION.DELETE_AND_ADD && valueRef === previousValue);
    }
    return value;
  }
  function assertInstanceType(value, type2, instance, field) {
    if (!(value instanceof type2)) {
      throw new EncodeSchemaError(`a '${type2.name}' was expected, but '${value && value.constructor.name}' was provided in ${instance.constructor.name}#${field}`);
    }
  }
  function findShadowedAccessor(ref) {
    const ctor = ref.constructor;
    const descriptors = ctor[Symbol.metadata]?.[$descriptors];
    for (const field in descriptors) {
      if (descriptors[field].get !== void 0 && Object.prototype.hasOwnProperty.call(ref, field)) {
        return `@colyseus/schema: ${ctor.name}.${field} is an own property that hides its synced accessor, so its changes are never tracked. Set "useDefineForClassFields": false (TypeScript, esbuild); in plain JavaScript, assign it in the constructor instead of declaring a class field.`;
      }
    }
  }
  function assertNoShadowedAccessor(ref) {
    const message = findShadowedAccessor(ref);
    if (message !== void 0) {
      throw new EncodeSchemaError(message);
    }
  }
  function warnShadowedAccessor(ref) {
    const message = findShadowedAccessor(ref);
    if (message !== void 0) {
      console.warn(message);
    }
  }
  function isIndexKey(key) {
    if (typeof key === "symbol") {
      return false;
    }
    let c = key.charCodeAt(0);
    if (!(c >= 48 && c <= 57)) {
      return false;
    }
    if (c === 48) {
      return key.length === 1;
    }
    for (let i = 1, len = key.length; i < len; i++) {
      c = key.charCodeAt(i);
      if (c < 48 || c > 57) {
        return false;
      }
    }
    return true;
  }
  function isBuilder(value) {
    return value != null && value[$builder] === true;
  }
  function primitive(name) {
    return (() => new FieldBuilder(name));
  }
  function resolveChild(child) {
    if (isBuilder(child)) {
      const inner = child["_type"];
      const hint = typeof inner === "string" ? `use the type name instead: t.array("${inner}")` : `collections accept a Schema class or a primitive type name ("string", "number", \u2026)`;
      throw new Error(`t.array/map/set/collection(): a t.* builder is not a valid element type \u2014 ${hint}.`);
    }
    return child;
  }
  function quantizedFactory(opts) {
    return new FieldBuilder({ quantized: resolveQuantize(opts) });
  }
  function entity(constructor) {
    TypeContext.register(constructor);
    return constructor;
  }
  function view(tag = DEFAULT_VIEW_TAG) {
    return function(target2, fieldName) {
      const metadata = Metadata.initialize(target2.constructor);
      Metadata.setTag(metadata, fieldName, tag);
    };
  }
  function unreliable(target2, field) {
    const metadata = Metadata.initialize(target2.constructor);
    Metadata.setUnreliable(metadata, field);
  }
  function patchOnly(target2, field) {
    const metadata = Metadata.initialize(target2.constructor);
    Metadata.setPatchOnly(metadata, field);
  }
  function fullStateOnly(target2, field) {
    const metadata = Metadata.initialize(target2.constructor);
    Metadata.setFullStateOnly(metadata, field);
  }
  function type(type2, options) {
    return function(target2, field) {
      const constructor = target2.constructor;
      if (!type2) {
        throw new Error(`${constructor.name}: @type() reference provided for "${field}" is undefined. Make sure you don't have any circular dependencies.`);
      }
      type2 = getNormalizedType(type2, `${constructor.name}.${field}`);
      TypeContext.register(constructor);
      const parentClass = Object.getPrototypeOf(constructor);
      const parentMetadata = parentClass[Symbol.metadata];
      const metadata = Metadata.initialize(constructor);
      let fieldIndex = metadata[field];
      if (metadata[fieldIndex] !== void 0) {
        if (metadata[fieldIndex].deprecated) {
          return;
        } else if (metadata[fieldIndex].type !== void 0) {
          const e = new Error(`@colyseus/schema: Duplicate '${field}' definition on '${constructor.name}'.
Check @type() annotation`);
          throw new Error(`${e.message} ${e.stack.split("\n")[4].trim()}`);
        }
      } else {
        fieldIndex = metadata[$numFields] ?? (parentMetadata && parentMetadata[$numFields]) ?? -1;
        fieldIndex++;
      }
      if (options && options.manual) {
        Metadata.addField(metadata, fieldIndex, field, type2, {
          // do not declare getter/setter descriptor
          enumerable: true,
          configurable: true,
          writable: true
        });
      } else {
        const { complexTypeKlass, childType } = resolveFieldType(type2);
        Metadata.addField(metadata, fieldIndex, field, type2, getPropertyDescriptor(field, fieldIndex, childType, complexTypeKlass));
      }
      if (metadata[$descriptors][field]) {
        Object.defineProperty(target2, field, metadata[$descriptors][field]);
      }
      if (typeof type2 === "string" || isQuantizedType(type2)) {
        if (!metadata[$encoders]) {
          Object.defineProperty(metadata, $encoders, {
            value: [],
            enumerable: false,
            configurable: true,
            writable: true
          });
        }
        metadata[$encoders][fieldIndex] = typeof type2 === "string" ? encode[type2] : makeQuantizedEncoder(type2.quantized);
      }
    };
  }
  function makePrimitiveSetter(fieldName, fieldIndex, type2) {
    const typeofTarget = PRIMITIVE_TYPEOF[type2];
    const allowNull = type2 === "string";
    const isBool = type2 === "boolean";
    return function(value) {
      const values = this[$values];
      const previousValue = values[fieldIndex];
      if (value === previousValue)
        return;
      if (value !== void 0 && value !== null) {
        if (!isBool && typeofTarget !== void 0 && typeof value !== typeofTarget && !(allowNull && value === null)) {
          const ctorSuffix = value && value.constructor ? ` (${value.constructor.name})` : "";
          throw new EncodeSchemaError(`a '${typeofTarget}' was expected, but '${JSON.stringify(value)}'${ctorSuffix} was provided in ${this.constructor.name}#${fieldName}`);
        }
        this.constructor[$track](this[$changes], fieldIndex, OPERATION.ADD);
      } else if (previousValue !== void 0 && previousValue !== null) {
        this[$changes].delete(fieldIndex);
      }
      values[fieldIndex] = value;
    };
  }
  function makeSchemaRefSetter(fieldName, fieldIndex, type2) {
    return function(value) {
      const values = this[$values];
      const previousValue = values[fieldIndex];
      if (value === previousValue)
        return;
      if (value !== void 0 && value !== null) {
        assertInstanceType(value, type2, this, fieldName);
        const changeTree = this[$changes];
        const ctor = this.constructor;
        if (previousValue !== void 0 && previousValue !== null && previousValue[$changes]) {
          changeTree.root?.remove(previousValue[$changes]);
          ctor[$track](changeTree, fieldIndex, OPERATION.DELETE_AND_ADD);
        } else {
          ctor[$track](changeTree, fieldIndex, OPERATION.ADD);
        }
        value[$changes]?.setParent(this, changeTree.root, fieldIndex);
      } else if (previousValue !== void 0 && previousValue !== null) {
        this[$changes].delete(fieldIndex);
      }
      values[fieldIndex] = value;
    };
  }
  function makeCollectionSetter(_fieldName, fieldIndex, type2, complexTypeKlass) {
    const isArrayKlass = complexTypeKlass.constructor === ArraySchema;
    const isMapKlass = complexTypeKlass.constructor === MapSchema;
    return function(value) {
      const values = this[$values];
      const previousValue = values[fieldIndex];
      if (value === previousValue)
        return;
      if (value !== void 0 && value !== null) {
        if (isArrayKlass && !(value instanceof ArraySchema)) {
          const array = new ArraySchema();
          array[$childType] = type2;
          array.push(...value);
          value = array;
        } else if (isMapKlass && !(value instanceof MapSchema)) {
          const map = new MapSchema();
          map[$childType] = type2;
          if (value instanceof Map) {
            value.forEach((v, k) => map.set(k, v));
          } else {
            for (const k in value) {
              map.set(k, value[k]);
            }
          }
          value = map;
        } else {
          value[$childType] = type2;
        }
        const changeTree = this[$changes];
        const ctor = this.constructor;
        if (previousValue !== void 0 && previousValue !== null && previousValue[$changes]) {
          changeTree.root?.remove(previousValue[$changes]);
          ctor[$track](changeTree, fieldIndex, OPERATION.DELETE_AND_ADD);
        } else {
          ctor[$track](changeTree, fieldIndex, OPERATION.ADD);
        }
        value[$changes]?.setParent(this, changeTree.root, fieldIndex);
      } else if (previousValue !== void 0 && previousValue !== null) {
        this[$changes].delete(fieldIndex);
      }
      values[fieldIndex] = value;
    };
  }
  function makeQuantizedSetter(fieldName, fieldIndex, desc) {
    return function(value) {
      const values = this[$values];
      const previousValue = values[fieldIndex];
      if (value !== void 0 && value !== null) {
        if (typeof value !== "number") {
          throw new EncodeSchemaError(`a 'number' was expected, but '${JSON.stringify(value)}' was provided in ${this.constructor.name}#${fieldName}`);
        }
        value = dequantize(desc, quantize(desc, value));
        if (value === previousValue)
          return;
        this.constructor[$track](this[$changes], fieldIndex, OPERATION.ADD);
      } else {
        if (value === previousValue)
          return;
        if (previousValue !== void 0 && previousValue !== null) {
          this[$changes].delete(fieldIndex);
        }
      }
      values[fieldIndex] = value;
    };
  }
  function getPropertyDescriptor(fieldName, fieldIndex, type2, complexTypeKlass) {
    let setter;
    if (complexTypeKlass) {
      setter = makeCollectionSetter(fieldName, fieldIndex, type2, complexTypeKlass);
    } else if (typeof type2 === "string") {
      setter = makePrimitiveSetter(fieldName, fieldIndex, type2);
    } else if (isQuantizedType(type2)) {
      setter = makeQuantizedSetter(fieldName, fieldIndex, type2.quantized);
    } else {
      setter = makeSchemaRefSetter(fieldName, fieldIndex, type2);
    }
    return {
      // Quantized stores the already-snapped float, so the getter is the plain
      // $values read — the field yields dequant(q) with no per-read math.
      get: function() {
        return this[$values][fieldIndex];
      },
      set: setter,
      enumerable: true,
      configurable: true
    };
  }
  function deprecated(throws = true) {
    return function(klass, field) {
      const metadata = Metadata.initialize(klass.constructor);
      Metadata.setDeprecated(metadata, field);
      if (throws) {
        metadata[$descriptors] ?? (metadata[$descriptors] = {});
        metadata[$descriptors][field] = {
          get: function() {
            throw new Error(`${field} is deprecated.`);
          },
          set: function(_value) {
          },
          enumerable: false,
          configurable: true
        };
        Object.defineProperty(klass, field, metadata[$descriptors][field]);
      }
    };
  }
  function defineTypes(target2, fields, options) {
    if (!defineTypesWarned) {
      defineTypesWarned = true;
      console.warn("@colyseus/schema: defineTypes() is deprecated and will be removed in a future release. Use schema() with t.* field builders instead \u2192 https://docs.colyseus.io/state/schema");
    }
    for (let field in fields) {
      type(fields[field], options)(target2.prototype, field);
    }
    return target2;
  }
  function makeAutoDefaultFactory(rawType) {
    if (rawType && typeof rawType === "object") {
      if (rawType.array !== void 0) {
        return () => new ArraySchema();
      }
      if (rawType.map !== void 0) {
        return () => new MapSchema();
      }
      if (rawType.set !== void 0) {
        return () => new SetSchema();
      }
      if (rawType.collection !== void 0) {
        return () => new CollectionSchema();
      }
      if (rawType.stream !== void 0) {
        return () => new StreamSchema();
      }
    } else if (typeof rawType === "function" && Schema.is(rawType)) {
      if (!rawType.prototype.initialize || rawType.prototype.initialize.length === 0) {
        return () => new rawType();
      }
    }
    return void 0;
  }
  function schema(fieldsAndMethods, name, inherits = Schema) {
    if (fieldsAndMethods == null || typeof fieldsAndMethods !== "object") {
      throw new Error(`schema(): first argument must be a fields object (got ${typeof fieldsAndMethods}).`);
    }
    const fields = {};
    const methods = {};
    const defaultValues = {};
    const defaultFactories = {};
    const assignDefault = (field, value) => {
      if (typeof value === "function") {
        defaultFactories[field] = value;
      } else if (value && typeof value.clone === "function") {
        defaultFactories[field] = () => value.clone();
      } else {
        defaultValues[field] = value;
      }
    };
    const seedDefault = (field, def) => {
      if (def.hasDefault) {
        assignDefault(field, def.default);
      } else if (!def.optional) {
        const factory = makeAutoDefaultFactory(def.type);
        if (factory) {
          defaultFactories[field] = factory;
        }
      }
    };
    const viewTagFields = {};
    const unreliableFields = [];
    const patchOnlyFields = [];
    const deprecatedFields = {};
    const fullStateOnlyFields = [];
    const streamFields = [];
    const streamPriorityFields = {};
    const optionalFields = [];
    for (const fieldName in fieldsAndMethods) {
      const value = fieldsAndMethods[fieldName];
      const where = `schema(${name ? `'${name}'` : ""}): field '${fieldName}'`;
      if (isBuilder(value)) {
        const def = value["toDefinition"]();
        if (def.noSync) {
          if (def.view !== void 0 || def.unreliable || def.patchOnly || def.fullStateOnly || def.stream) {
            throw new Error(`${where} uses .noSync() together with a sync-only modifier (.view/.unreliable/.patchOnly/.fullStateOnly/.stream). A local-only field cannot be synchronized.`);
          }
          seedDefault(fieldName, def);
          continue;
        }
        if (def.patchOnly && def.fullStateOnly) {
          throw new Error(`${where} uses .patchOnly() together with .fullStateOnly(). Those are the only two delivery channels, so the field would never reach a client \u2014 use .noSync() if that is intended.`);
        }
        const normalizedType = getNormalizedType(def.type, where);
        if (typeof normalizedType === "function" && !Schema.is(normalizedType)) {
          throw new Error(`${where} is a synced ref to non-Schema class '${normalizedType.name || "(anonymous)"}' \u2014 use .noSync(), or Metadata.setFields().`);
        }
        fields[fieldName] = normalizedType;
        if (def.view !== void 0) {
          viewTagFields[fieldName] = def.view;
        }
        if (def.unreliable) {
          unreliableFields.push(fieldName);
        }
        if (def.patchOnly) {
          patchOnlyFields.push(fieldName);
        }
        if (def.deprecated) {
          deprecatedFields[fieldName] = def.deprecatedThrows;
        }
        if (def.fullStateOnly) {
          fullStateOnlyFields.push(fieldName);
        }
        if (def.stream) {
          streamFields.push(fieldName);
        }
        if (def.streamPriority !== void 0) {
          streamPriorityFields[fieldName] = def.streamPriority;
        }
        if (def.optional) {
          optionalFields.push(fieldName);
        }
        seedDefault(fieldName, def);
      } else if (typeof value === "function") {
        if (Schema.is(value)) {
          fields[fieldName] = value;
          if (!value.prototype.initialize || value.prototype.initialize.length === 0) {
            defaultFactories[fieldName] = () => new value();
          }
        } else {
          methods[fieldName] = value;
        }
      } else {
        throw new Error(`${where} must be a t.* builder, Schema subclass, or method (got ${typeof value}).`);
      }
    }
    const applyDefaults = (target2) => {
      for (const fieldName in defaultValues) {
        target2[fieldName] = defaultValues[fieldName];
      }
      for (const fieldName in defaultFactories) {
        target2[fieldName] = defaultFactories[fieldName]();
      }
    };
    const getDefaultValues = () => {
      const defaults = {};
      applyDefaults(defaults);
      return defaults;
    };
    const getParentProps = (props) => {
      const fieldNames = Object.keys(fields);
      const parentProps = {};
      for (const key in props) {
        if (!fieldNames.includes(key)) {
          parentProps[key] = props[key];
        }
      }
      return parentProps;
    };
    const hasInitialize = typeof methods.initialize === "function";
    const initialize = methods.initialize ?? inherits._initialize;
    const klass = class extends inherits {
      constructor(...args) {
        const props = args[0];
        if (props === void 0) {
          super();
          applyDefaults(this);
        } else {
          super(Object.assign(getDefaultValues(), hasInitialize ? getParentProps(props) : props));
        }
        if (initialize && new.target === klass) {
          initialize.apply(this, args);
        }
      }
    };
    if (name) {
      Object.defineProperty(klass, "name", { value: name });
    }
    Metadata.setFields(klass, fields);
    klass._getDefaultValues = getDefaultValues;
    klass._initialize = initialize;
    Object.assign(klass.prototype, methods);
    for (const fieldName in viewTagFields) {
      view(viewTagFields[fieldName])(klass.prototype, fieldName);
    }
    for (const fieldName of unreliableFields) {
      unreliable(klass.prototype, fieldName);
    }
    for (const fieldName of patchOnlyFields) {
      patchOnly(klass.prototype, fieldName);
    }
    for (const fieldName in deprecatedFields) {
      deprecated(deprecatedFields[fieldName])(klass.prototype, fieldName);
    }
    if (fullStateOnlyFields.length > 0 || streamFields.length > 0) {
      const metadata = klass[Symbol.metadata];
      for (const fieldName of fullStateOnlyFields) {
        Metadata.setFullStateOnly(metadata, fieldName);
      }
      for (const fieldName of streamFields) {
        Metadata.setStream(metadata, fieldName);
      }
      for (const fieldName in streamPriorityFields) {
        Metadata.setStreamPriority(metadata, fieldName, streamPriorityFields[fieldName]);
      }
    }
    if (optionalFields.length > 0) {
      const metadata = klass[Symbol.metadata];
      for (const fieldName of optionalFields) {
        metadata[metadata[fieldName]].optional = true;
      }
    }
    klass.extend = (childFields, childName) => schema(childFields, childName, klass);
    return klass;
  }
  function getIndent(level) {
    return new Array(level).fill(0).map((_, i) => i === level - 1 ? `\u2514\u2500 ` : `   `).join("");
  }
  function dumpChanges(schema2) {
    const $root = schema2[$changes].root;
    const dump = {
      ops: {},
      refs: []
    };
    let current = $root.changes.next;
    while (current) {
      const changeTree = current.changeTree;
      if (changeTree === void 0) {
        current = current.next;
        continue;
      }
      dump.refs.push(`refId#${changeTree.ref[$refId]}`);
      changeTree.forEach((index, op) => {
        if (index < 0 || !op)
          return;
        const opName = OPERATION[op];
        if (!dump.ops[opName]) {
          dump.ops[opName] = 0;
        }
        dump.ops[opName]++;
      });
      current = current.next;
    }
    return dump;
  }
  function moveSubtreeToTailVisit(root, tree) {
    if (_movedToTail.has(tree))
      return;
    _movedToTail.add(tree);
    root.moveToTail(tree);
    tree.forEachChildWithCtx(root, moveSubtreeToTailVisit);
  }
  function spliceOne(arr, index) {
    if (index === -1 || index >= arr.length) {
      return false;
    }
    const len = arr.length - 1;
    for (let i = index; i < len; i++) {
      arr[i] = arr[i + 1];
    }
    arr.length = len;
    return true;
  }
  function _clearViewBitFromAllTrees(root, slot, bit) {
    const clearMask = ~bit;
    const trees = root.changeTrees;
    for (const refId in trees) {
      const tree = trees[refId];
      const v = tree.visibleViews;
      if (v !== void 0 && slot < v.length)
        v[slot] &= clearMask;
      const s = tree.subscribedViews;
      if (s !== void 0 && slot < s.length)
        s[slot] &= clearMask;
      const t2 = tree.tagViews;
      if (t2 !== void 0) {
        t2.forEach((bitmap) => {
          if (slot < bitmap.length)
            bitmap[slot] &= clearMask;
        });
      }
    }
  }
  function describeArg(value) {
    if (value === void 0) {
      return "undefined";
    }
    if (value === null) {
      return "null";
    }
    const type2 = typeof value;
    if (type2 === "string") {
      return JSON.stringify(value.length > 30 ? `${value.slice(0, 30)}\u2026` : value);
    }
    if (type2 !== "object" && type2 !== "function") {
      return `${type2} ${String(value)}`;
    }
    if (Array.isArray(value)) {
      return `Array(${value.length})`;
    }
    return value.constructor?.name ?? "Object";
  }
  function ensureStructSwitch(ctx) {
    if (ctx.structSwitchEmitted)
      return;
    if (ctx.shouldEmitSwitch) {
      ctx.buffer[ctx.it.offset++] = SWITCH_TO_STRUCTURE & 255;
      encode.number(ctx.buffer, ctx.ref[$refId], ctx.it);
    }
    ctx.structSwitchEmitted = true;
  }
  function encodeFullSyncCb(ctx, fieldIndex) {
    encodeChangeCb(ctx, fieldIndex, OPERATION.ADD);
  }
  function _fullSyncWalk(ctx, changeTree) {
    if (changeTree._fullSyncGen === ctx.gen)
      return;
    changeTree._fullSyncGen = ctx.gen;
    const visibleHere = !ctx.hasView || ctx.view.isChangeTreeVisible(changeTree);
    const desc = changeTree.encDescriptor;
    const filtered = changeTree.isFiltered;
    if (visibleHere && _treeEmitsIn(ctx.emitFiltered, filtered, desc)) {
      ctx.changeTree = changeTree;
      ctx.ref = changeTree.ref;
      ctx.encoder = desc.encoder;
      ctx.filter = desc.filter;
      ctx.metadata = desc.metadata;
      ctx.treeIsFiltered = filtered;
      ctx.isSchema = desc.isSchema;
      ctx.filterBitmask = desc.filterBitmask;
      ctx.tags = desc.tags;
      ctx.structSwitchEmitted = false;
      ctx.shouldEmitSwitch = ctx.hasView || ctx.it.offset > ctx.initialOffset || changeTree !== ctx.rootChangeTree;
      if (changeTree.isArray && changeTree.collDirty.size > 0) {
        changeTree.flags |= PENDING_SHIPPED_BY_FULL_SYNC;
      }
      forEachLiveWithCtx(changeTree, ctx, encodeFullSyncCb);
    }
    if (filtered && !ctx.emitFiltered)
      return;
    if (!(filtered || desc.hasViewRef) || changeTree.isStreamCollection) {
      forEachChildWithCtx(changeTree, ctx, _fullSyncWalkChildCb);
    } else {
      _fullSyncWalkGated(ctx, changeTree, visibleHere);
    }
  }
  function _fullSyncWalkGated(ctx, changeTree, visibleHere) {
    ctx.walkParent = changeTree;
    ctx.walkParentVisible = visibleHere;
    forEachChildWithCtx(changeTree, ctx, _fullSyncWalkGatedChildCb);
  }
  function _fullSyncWalkChildCb(ctx, child, _index) {
    _fullSyncWalk(ctx, child);
  }
  function _fullSyncWalkGatedChildCb(ctx, child, index) {
    const parent = ctx.walkParent;
    const parentVisible = ctx.walkParentVisible;
    if (!_fullSyncEdgeIntroduces(ctx, parent, parentVisible, child, index))
      return;
    _fullSyncWalk(ctx, child);
    ctx.walkParent = parent;
    ctx.walkParentVisible = parentVisible;
  }
  function _fullSyncEdgeIntroduces(ctx, parent, parentVisible, child, index) {
    if (!parent._isSchema) {
      return parentVisible || !child.isFiltered;
    }
    const tag = parent.encDescriptor.tags[index];
    if (!ctx.emitFiltered)
      return tag === void 0;
    if (!child.isFiltered)
      return true;
    if (!parentVisible)
      return false;
    if (tag === void 0 || tag === DEFAULT_VIEW_TAG)
      return true;
    const filter = parent.encDescriptor.filter;
    return filter === void 0 || filter(parent.ref, index, ctx.view);
  }
  function _treeEmitsIn(emitFiltered, filtered, desc) {
    return emitFiltered ? filtered || desc.hasAnyView : !filtered;
  }
  function encodeChangeCb(ctx, fieldIndex, op) {
    if (fieldIndex < 0) {
      if (ctx.treeIsFiltered !== ctx.emitFiltered)
        return;
      ensureStructSwitch(ctx);
      ctx.buffer[ctx.it.offset++] = Math.abs(fieldIndex) & 255;
      return;
    }
    const fieldFiltered = ctx.isSchema ? ctx.treeIsFiltered || (fieldIndex < 32 ? (ctx.filterBitmask & 1 << fieldIndex) !== 0 : ctx.tags[fieldIndex] !== void 0) : ctx.treeIsFiltered;
    if (fieldFiltered !== ctx.emitFiltered)
      return;
    const operation = ctx.isEncodeAll ? OPERATION.ADD : op;
    if (operation === void 0)
      return;
    if (ctx.filter !== void 0 && !ctx.filter(ctx.ref, fieldIndex, ctx.view))
      return;
    ensureStructSwitch(ctx);
    ctx.encoder(ctx.self, ctx.buffer, ctx.changeTree, fieldIndex, operation, ctx.it, ctx.isEncodeAll, ctx.hasView, ctx.metadata);
  }
  function concatBytes(a, b) {
    const result = new Uint8Array(a.length + b.length);
    result.set(a, 0);
    result.set(b, a.length);
    return result;
  }
  function getDecoderStateCallbacks(decoder2) {
    const $root = decoder2.root;
    const callbacks = $root.callbacks;
    const onAddCalls = /* @__PURE__ */ new WeakMap();
    let currentOnAddCallback;
    decoder2.triggerChanges = function(allChanges) {
      const uniqueRefIds = /* @__PURE__ */ new Set();
      for (let i = 0, l = allChanges.length; i < l; i++) {
        const change = allChanges[i];
        const refId = change.refId;
        const ref = change.ref;
        const $callbacks = callbacks[refId];
        if (!$callbacks) {
          continue;
        }
        if ((change.op & OPERATION.DELETE) === OPERATION.DELETE && Schema.isSchema(change.previousValue)) {
          const deleteCallbacks = callbacks[change.previousValue[$refId]]?.[OPERATION.DELETE];
          for (let i2 = deleteCallbacks?.length - 1; i2 >= 0; i2--) {
            deleteCallbacks[i2]();
          }
        }
        if (Schema.isSchema(ref)) {
          if (!uniqueRefIds.has(refId)) {
            const replaceCallbacks = $callbacks?.[OPERATION.REPLACE];
            for (let i2 = replaceCallbacks?.length - 1; i2 >= 0; i2--) {
              replaceCallbacks[i2]();
            }
          }
          if ($callbacks.hasOwnProperty(change.field)) {
            const fieldCallbacks = $callbacks[change.field];
            for (let i2 = fieldCallbacks?.length - 1; i2 >= 0; i2--) {
              fieldCallbacks[i2](change.value, change.previousValue);
            }
          }
        } else {
          if ((change.op & OPERATION.DELETE) === OPERATION.DELETE) {
            if (change.previousValue !== void 0) {
              const deleteCallbacks = $callbacks[OPERATION.DELETE];
              for (let i2 = deleteCallbacks?.length - 1; i2 >= 0; i2--) {
                deleteCallbacks[i2](change.previousValue, change.dynamicIndex ?? change.field);
              }
            }
            if ((change.op & OPERATION.ADD) === OPERATION.ADD) {
              const addCallbacks = $callbacks[OPERATION.ADD];
              for (let i2 = addCallbacks?.length - 1; i2 >= 0; i2--) {
                addCallbacks[i2](change.value, change.dynamicIndex ?? change.field);
              }
            }
          } else if ((change.op & OPERATION.ADD) === OPERATION.ADD && change.previousValue !== change.value) {
            const addCallbacks = $callbacks[OPERATION.ADD];
            for (let i2 = addCallbacks?.length - 1; i2 >= 0; i2--) {
              addCallbacks[i2](change.value, change.dynamicIndex ?? change.field);
            }
          }
          if (change.value !== change.previousValue && (change.value !== void 0 || change.previousValue !== void 0)) {
            const replaceCallbacks = $callbacks[OPERATION.REPLACE];
            for (let i2 = replaceCallbacks?.length - 1; i2 >= 0; i2--) {
              replaceCallbacks[i2](change.value, change.dynamicIndex ?? change.field);
            }
          }
        }
        uniqueRefIds.add(refId);
      }
    };
    function getProxy(metadataOrType, context) {
      let metadata = context.instance?.constructor[Symbol.metadata] || metadataOrType;
      let isCollection = context.instance && typeof context.instance["forEach"] === "function" || metadataOrType && !Schema.is(metadataOrType);
      if (metadata && !isCollection) {
        const onAddListen = function(ref, prop, callback, immediate) {
          if (immediate && context.instance[prop] !== void 0 && !onAddCalls.has(currentOnAddCallback)) {
            callback(context.instance[prop], void 0);
          }
          return $root.addCallback(ref[$refId], prop, callback);
        };
        return new Proxy({
          listen: function listen(prop, callback, immediate = true) {
            if (context.instance) {
              return onAddListen(context.instance, prop, callback, immediate);
            } else {
              let detachCallback = () => {
              };
              context.onInstanceAvailable((ref, existing) => {
                detachCallback = onAddListen(ref, prop, callback, immediate && existing && !onAddCalls.has(currentOnAddCallback));
              });
              return () => detachCallback();
            }
          },
          onChange: function onChange(callback) {
            return $root.addCallback(context.instance[$refId], OPERATION.REPLACE, callback);
          },
          //
          // TODO: refactor `bindTo()` implementation.
          // There is room for improvement.
          //
          bindTo: function bindTo(targetObject, properties) {
            if (!properties) {
              properties = Object.keys(metadata).map((index) => metadata[index].name);
            }
            return $root.addCallback(context.instance[$refId], OPERATION.REPLACE, () => {
              properties.forEach((prop) => targetObject[prop] = context.instance[prop]);
            });
          }
        }, {
          get(target2, prop) {
            const metadataField = metadata[metadata[prop]];
            if (metadataField) {
              const instance = context.instance?.[prop];
              const onInstanceAvailable = ((callback) => {
                const unbind = $(context.instance).listen(prop, (value, _) => {
                  callback(value, false);
                  unbind?.();
                }, false);
                if (instance?.[$refId] !== void 0) {
                  callback(instance, true);
                }
              });
              return getProxy(metadataField.type, {
                // make sure refId is available, otherwise need to wait for the instance to be available.
                instance: instance?.[$refId] !== void 0 && instance,
                parentInstance: context.instance,
                onInstanceAvailable
              });
            } else {
              return target2[prop];
            }
          },
          has(target2, prop) {
            return metadata[prop] !== void 0;
          },
          set(_, _1, _2) {
            throw new Error("not allowed");
          },
          deleteProperty(_, _1) {
            throw new Error("not allowed");
          }
        });
      } else {
        const onAdd = function(ref, callback, immediate) {
          if (immediate) {
            ref.forEach((v, k) => callback(v, k));
          }
          return $root.addCallback(ref[$refId], OPERATION.ADD, (value, key) => {
            onAddCalls.set(callback, true);
            currentOnAddCallback = callback;
            callback(value, key);
            onAddCalls.delete(callback);
            currentOnAddCallback = void 0;
          });
        };
        const onRemove = function(ref, callback) {
          return $root.addCallback(ref[$refId], OPERATION.DELETE, callback);
        };
        const onChange = function(ref, callback) {
          return $root.addCallback(ref[$refId], OPERATION.REPLACE, callback);
        };
        return new Proxy({
          onAdd: function(callback, immediate = true) {
            if (context.instance) {
              return onAdd(context.instance, callback, immediate && !onAddCalls.has(currentOnAddCallback));
            } else if (context.onInstanceAvailable) {
              let detachCallback = () => {
              };
              context.onInstanceAvailable((ref, existing) => {
                detachCallback = onAdd(ref, callback, immediate && existing && !onAddCalls.has(currentOnAddCallback));
              });
              return () => detachCallback();
            }
          },
          onRemove: function(callback) {
            if (context.instance) {
              return onRemove(context.instance, callback);
            } else if (context.onInstanceAvailable) {
              let detachCallback = () => {
              };
              context.onInstanceAvailable((ref) => {
                detachCallback = onRemove(ref, callback);
              });
              return () => detachCallback();
            }
          },
          onChange: function(callback) {
            if (context.instance) {
              return onChange(context.instance, callback);
            } else if (context.onInstanceAvailable) {
              let detachCallback = () => {
              };
              context.onInstanceAvailable((ref) => {
                detachCallback = onChange(ref, callback);
              });
              return () => detachCallback();
            }
          }
        }, {
          get(target2, prop) {
            if (!target2[prop]) {
              throw new Error(`Can't access '${prop}' through callback proxy. access the instance directly.`);
            }
            return target2[prop];
          },
          has(target2, prop) {
            return target2[prop] !== void 0;
          },
          set(_, _1, _2) {
            throw new Error("not allowed");
          },
          deleteProperty(_, _1) {
            throw new Error("not allowed");
          }
        });
      }
    }
    function $(instance) {
      return getProxy(void 0, { instance });
    }
    return $;
  }
  function getRawChangesCallback(decoder2, callback) {
    decoder2.triggerChanges = callback;
  }
  function createPool(ctor, opts = {}) {
    return new SchemaPool(() => new ctor(), opts);
  }
  var SWITCH_TO_STRUCTURE, TYPE_ID, OPERATION, _g, $refId, $track, $encoder, $decoder, $filter, $getByIndex, $deleteByIndex, $resyncPrune, $changes, $childType, $proxyTarget, $onEncodeEnd, $reset, $onDecodeEnd, $values, $builder, $descriptors, $encodeDescriptor, $encoders, $numFields, $refTypeFieldIndexes, $viewFieldIndexes, $fieldIndexesByViewTag, $unreliableFieldIndexes, $patchOnlyFieldIndexes, $fullSyncSkipIndexes, $fullStateOnlyFieldIndexes, $streamFieldIndexes, $streamPriorities, textEncoder, _convoBuffer$1, _int32$1, _float32$1, _float64$1, _int64$1, hasBufferByteLength, utf8Length, encode, _convoBuffer, _int32, _float32, _float64, _uint64, _int64, decode, registeredTypes, identifiers, ARRAY_STREAM_NOT_SUPPORTED, WIRE_BY_BITS, _TypeContext, TypeContext, MAX_FIELDS, INHERITED_ARRAY_KEYS, Metadata, _invokeNoCtx$2, SchemaChangeRecorder, CollectionChangeRecorder, restageLiveCb, _invokeNoCtx$1, _grantVisited, _wasFiltered, EDGE_LIVE, EDGE_PUBLIC, EDGE_SHARES, EDGE_SATURATED, _cascadeRefreshCb, _invokeNoCtx, IS_FILTERED, IS_VISIBILITY_SHARED, IS_NEW, IS_UNRELIABLE, IS_PATCH_ONLY, IS_FULL_STATE_ONLY, IS_STREAM_COLLECTION, NEEDS_RESTAGE, PENDING_FILTER_REFRESH, PENDING_SHIPPED_BY_FULL_SYNC, REATTACHED_CHILD, HAS_OPEN_FIELD, INHERITABLE_FLAGS, ChangeTree, UntrackedChangeTree, encodeSchemaOperation, encodeMapEntry, encodeIndexedEntry, encodeKeyValueOperation, encodeArray, DEFINITION_MISMATCH, CollectionKind, decodeSchemaOperation, decodeKeyValueOperation, decodeArray, EncodeSchemaError, DEFAULT_SORT, ARRAY_PROXY_HANDLER, _a, _b, _c, _d, _e, _f, _g2, _ArraySchema, ArraySchema, MapJournal, _a2, _b2, _c2, _d2, _e2, _MapSchema, MapSchema, _a3, _b3, _c3, _d3, _e3, _CollectionSchema, CollectionSchema, _a4, _b4, _c4, _d4, _e4, _SetSchema, SetSchema, _a5, _b5, _c5, _d5, _e5, _StreamSchema, StreamSchema, _a6, FieldBuilder, arrayFactory, mapFactory, setFactory, collectionFactory, streamFactory, refFactory, t, DEFAULT_VIEW_TAG, PRIMITIVE_TYPEOF, defineTypesWarned, _a7, _b6, _c6, _d6, _Schema, Schema, $refIdDescriptor$1, _movedToTail, Root, _disposeRegistry, ARRAY_SNAPSHOT, StateView, _Encoder, Encoder, DecodingWarning, $refIdDescriptor, ReferenceTracker, Decoder, QuantizedDescriptor, ReflectionField, ReflectionType, Reflection, StateCallbackStrategy, Callbacks, SchemaPool;
  var init_build2 = __esm({
    "node_modules/@colyseus/schema/build/index.mjs"() {
      SWITCH_TO_STRUCTURE = 255;
      TYPE_ID = 213;
      (function(OPERATION2) {
        OPERATION2[OPERATION2["ADD"] = 128] = "ADD";
        OPERATION2[OPERATION2["REPLACE"] = 0] = "REPLACE";
        OPERATION2[OPERATION2["DELETE"] = 64] = "DELETE";
        OPERATION2[OPERATION2["DELETE_AND_MOVE"] = 96] = "DELETE_AND_MOVE";
        OPERATION2[OPERATION2["MOVE_AND_ADD"] = 160] = "MOVE_AND_ADD";
        OPERATION2[OPERATION2["DELETE_AND_ADD"] = 192] = "DELETE_AND_ADD";
        OPERATION2[OPERATION2["CLEAR"] = 10] = "CLEAR";
        OPERATION2[OPERATION2["REVERSE"] = 15] = "REVERSE";
        OPERATION2[OPERATION2["MOVE"] = 32] = "MOVE";
        OPERATION2[OPERATION2["DELETE_BY_REFID"] = 33] = "DELETE_BY_REFID";
        OPERATION2[OPERATION2["ADD_BY_REFID"] = 129] = "ADD_BY_REFID";
      })(OPERATION || (OPERATION = {}));
      Symbol.metadata ?? (Symbol.metadata = Symbol.for("Symbol.metadata"));
      _g = (function() {
        if (typeof globalThis !== "undefined")
          return globalThis;
        if (typeof global !== "undefined")
          return global;
        if (typeof self !== "undefined")
          return self;
        if (typeof window !== "undefined")
          return window;
        return {};
      })();
      if (typeof Symbol === "function" && typeof Symbol.for !== "function") {
        const REGISTRY_KEY = "colyseus.symbolRegistry";
        const registry = _g[REGISTRY_KEY] || (_g[REGISTRY_KEY] = /* @__PURE__ */ Object.create(null));
        Symbol.for = function(key) {
          return registry[key] || (registry[key] = Symbol(key));
        };
        Symbol.keyFor = function(sym) {
          for (const k in registry)
            if (registry[k] === sym)
              return k;
          return void 0;
        };
      }
      $refId = Symbol.for("$refId");
      $track = "~track";
      $encoder = "~encoder";
      $decoder = "~decoder";
      $filter = "~filter";
      $getByIndex = "~getByIndex";
      $deleteByIndex = "~deleteByIndex";
      $resyncPrune = "~resyncPrune";
      $changes = Symbol.for("$changes");
      $childType = Symbol.for("$childType");
      $proxyTarget = Symbol.for("$proxyTarget");
      $onEncodeEnd = "~onEncodeEnd";
      $reset = "~reset";
      $onDecodeEnd = "~onDecodeEnd";
      $values = Symbol.for("$values");
      $builder = "~builder";
      $descriptors = "~descriptors";
      $encodeDescriptor = "~__encodeDescriptor";
      $encoders = "~encoders";
      $numFields = "~__numFields";
      $refTypeFieldIndexes = "~__refTypeFieldIndexes";
      $viewFieldIndexes = "~__viewFieldIndexes";
      $fieldIndexesByViewTag = "$__fieldIndexesByViewTag";
      $unreliableFieldIndexes = "~__unreliableFieldIndexes";
      $patchOnlyFieldIndexes = "~__patchOnlyFieldIndexes";
      $fullSyncSkipIndexes = "~__fullSyncSkipIndexes";
      $fullStateOnlyFieldIndexes = "~__fullStateOnlyFieldIndexes";
      $streamFieldIndexes = "~__streamFieldIndexes";
      $streamPriorities = "~__streamPriorities";
      try {
        textEncoder = new TextEncoder();
      } catch (e) {
      }
      _convoBuffer$1 = new ArrayBuffer(8);
      _int32$1 = new Int32Array(_convoBuffer$1);
      _float32$1 = new Float32Array(_convoBuffer$1);
      _float64$1 = new Float64Array(_convoBuffer$1);
      _int64$1 = new BigInt64Array(_convoBuffer$1);
      hasBufferByteLength = typeof Buffer !== "undefined" && Buffer.byteLength;
      utf8Length = hasBufferByteLength ? Buffer.byteLength : utf8LengthFallback;
      encode = {
        int8: int8$1,
        uint8: uint8$1,
        int16: int16$1,
        uint16: uint16$1,
        int32: int32$1,
        uint32: uint32$1,
        int64: int64$1,
        uint64: uint64$1,
        bigint64: bigint64$1,
        biguint64: biguint64$1,
        float32: float32$1,
        float64: float64$1,
        boolean: boolean$1,
        string: string$1,
        number: number$1,
        utf8Write,
        utf8Length
      };
      _convoBuffer = new ArrayBuffer(8);
      _int32 = new Int32Array(_convoBuffer);
      _float32 = new Float32Array(_convoBuffer);
      _float64 = new Float64Array(_convoBuffer);
      _uint64 = new BigUint64Array(_convoBuffer);
      _int64 = new BigInt64Array(_convoBuffer);
      decode = {
        utf8Read,
        int8,
        uint8,
        int16,
        uint16,
        int32,
        uint32,
        float32,
        float64,
        int64,
        uint64,
        bigint64,
        biguint64,
        boolean,
        string,
        number,
        stringCheck
      };
      registeredTypes = {};
      identifiers = /* @__PURE__ */ new Map();
      ARRAY_STREAM_NOT_SUPPORTED = "ArraySchema does not support streaming \u2014 positional ops (splice / unshift / reverse) shift subsequent indexes, so holding ADDs back for a later tick under `maxPerTick` would desync the decoder. Use `t.stream(X)` (stable monotonic positions) or `t.map(X).stream()` (stable keys) instead.";
      WIRE_BY_BITS = {
        8: "uint8",
        16: "uint16",
        32: "uint32"
      };
      _TypeContext = class _TypeContext {
        constructor(rootClass) {
          __publicField(this, "types", {});
          __publicField(this, "schemas", /* @__PURE__ */ new Map());
          __publicField(this, "hasFilters", false);
          if (rootClass) {
            this.discoverTypes(rootClass);
          }
        }
        static register(target2) {
          const parent = Object.getPrototypeOf(target2);
          if (parent !== Schema) {
            let inherits = _TypeContext.inheritedTypes.get(parent);
            if (!inherits) {
              inherits = /* @__PURE__ */ new Set();
              _TypeContext.inheritedTypes.set(parent, inherits);
            }
            inherits.add(target2);
          }
        }
        static cache(rootClass) {
          let context = _TypeContext.cachedContexts.get(rootClass);
          if (!context) {
            context = new _TypeContext(rootClass);
            _TypeContext.cachedContexts.set(rootClass, context);
          }
          return context;
        }
        has(schema2) {
          return this.schemas.has(schema2);
        }
        get(typeid) {
          return this.types[typeid];
        }
        add(schema2, typeid = this.schemas.size) {
          if (this.schemas.has(schema2)) {
            return false;
          }
          this.types[typeid] = schema2;
          if (schema2[Symbol.metadata] == null) {
            Metadata.initialize(schema2);
          }
          this.schemas.set(schema2, typeid);
          return true;
        }
        getTypeId(klass) {
          return this.schemas.get(klass);
        }
        discoverTypes(klass) {
          if (!this.add(klass)) {
            return;
          }
          _TypeContext.inheritedTypes.get(klass)?.forEach((child) => {
            this.discoverTypes(child);
          });
          let parent = klass;
          while ((parent = Object.getPrototypeOf(parent)) && parent !== Schema && // stop at root (Schema)
          parent !== Function.prototype) {
            this.discoverTypes(parent);
          }
          const metadata = klass[Symbol.metadata];
          if (metadata[$viewFieldIndexes] || metadata[$streamFieldIndexes]) {
            this.hasFilters = true;
          }
          for (const fieldIndex in metadata) {
            const index = fieldIndex;
            const fieldType = metadata[index].type;
            if (typeof fieldType === "string") {
              continue;
            }
            if (isQuantizedType(fieldType)) {
              continue;
            }
            if (typeof fieldType === "function") {
              this.discoverTypes(fieldType);
            } else {
              const type2 = Object.values(fieldType)[0];
              if (typeof type2 === "string") {
                continue;
              }
              this.discoverTypes(type2);
            }
          }
        }
        debug() {
          return `TypeContext ->
	Schema types: ${this.schemas.size}
	hasFilters: ${this.hasFilters}`;
        }
      };
      /**
       * For inheritance support
       * Keeps track of which classes extends which. (parent -> children)
       *
       * Both are weak: `Reflection.decode()` makes new classes on every
       * handshake (an SDK's state and `room.input()` class per join), and they
       * must go away with their decoder instead of living here forever.
       */
      __publicField(_TypeContext, "inheritedTypes", /* @__PURE__ */ new WeakMap());
      __publicField(_TypeContext, "cachedContexts", /* @__PURE__ */ new WeakMap());
      TypeContext = _TypeContext;
      MAX_FIELDS = 63;
      INHERITED_ARRAY_KEYS = [
        $refTypeFieldIndexes,
        $unreliableFieldIndexes,
        $patchOnlyFieldIndexes,
        $fullSyncSkipIndexes,
        $fullStateOnlyFieldIndexes,
        $streamFieldIndexes,
        $encoders
      ];
      Metadata = {
        addField(metadata, index, name, type2, descriptor) {
          if (index >= MAX_FIELDS) {
            throw new Error(`Can't define field '${name}'.
Schema instances may only have up to ${MAX_FIELDS} fields.`);
          }
          metadata[index] = Object.assign(
            metadata[index] || {},
            // avoid overwriting previous field metadata (@deprecated / @unreliable)
            {
              type: type2,
              // callers pass it normalized
              index,
              name
            }
          );
          Object.defineProperty(metadata, $descriptors, {
            value: metadata[$descriptors] || {},
            enumerable: false,
            configurable: true
          });
          if (descriptor) {
            metadata[$descriptors][name] = descriptor;
          } else {
            metadata[$descriptors][name] = {
              value: void 0,
              writable: true,
              enumerable: true,
              configurable: true
            };
          }
          Object.defineProperty(metadata, $numFields, {
            value: index,
            enumerable: false,
            configurable: true
          });
          Object.defineProperty(metadata, name, {
            value: index,
            enumerable: false,
            configurable: true
          });
          if (typeof metadata[index].type !== "string" && !isQuantizedType(metadata[index].type)) {
            if (metadata[$refTypeFieldIndexes] === void 0) {
              Object.defineProperty(metadata, $refTypeFieldIndexes, {
                value: [],
                enumerable: false,
                configurable: true
              });
            }
            metadata[$refTypeFieldIndexes].push(index);
          }
          const t2 = metadata[index].type;
          if (t2 && typeof t2 === "object" && t2["stream"] !== void 0) {
            if (t2.array !== void 0) {
              throw new Error(ARRAY_STREAM_NOT_SUPPORTED);
            }
            metadata[index].stream = true;
            if (!metadata[$streamFieldIndexes]) {
              Object.defineProperty(metadata, $streamFieldIndexes, {
                value: [],
                enumerable: false,
                configurable: true,
                writable: true
              });
            }
            if (!metadata[$streamFieldIndexes].includes(index)) {
              metadata[$streamFieldIndexes].push(index);
            }
            const priorityFn = type2?.priority;
            if (typeof priorityFn === "function") {
              Metadata.setStreamPriority(metadata, name, priorityFn);
            }
          }
        },
        setTag(metadata, fieldName, tag) {
          const index = metadata[fieldName];
          const field = metadata[index];
          field.tag = tag;
          if (!metadata[$viewFieldIndexes]) {
            Object.defineProperty(metadata, $viewFieldIndexes, {
              value: [],
              enumerable: false,
              configurable: true
            });
            Object.defineProperty(metadata, $fieldIndexesByViewTag, {
              value: {},
              enumerable: false,
              configurable: true
            });
          }
          metadata[$viewFieldIndexes].push(index);
          if (tag < 0) {
            if (!metadata[$fieldIndexesByViewTag][tag]) {
              metadata[$fieldIndexesByViewTag][tag] = [];
            }
            metadata[$fieldIndexesByViewTag][tag].push(index);
          } else {
            for (let bits = tag; bits > 0; bits &= bits - 1) {
              const bit = bits & -bits;
              if (!metadata[$fieldIndexesByViewTag][bit]) {
                metadata[$fieldIndexesByViewTag][bit] = [];
              }
              metadata[$fieldIndexesByViewTag][bit].push(index);
            }
          }
        },
        setUnreliable(metadata, fieldName) {
          const index = metadata[fieldName];
          const fieldType = metadata[index].type;
          if (typeof fieldType !== "string") {
            throw new Error(`@unreliable cannot be applied to ref-type field "${fieldName}". For ref-type fields, mark each primitive sub-field with @unreliable instead. See README "Limitations and best practices".`);
          }
          metadata[index].unreliable = true;
          if (!metadata[$unreliableFieldIndexes]) {
            Object.defineProperty(metadata, $unreliableFieldIndexes, {
              value: [],
              enumerable: false,
              configurable: true,
              writable: true
            });
          }
          metadata[$unreliableFieldIndexes].push(index);
        },
        setPatchOnly(metadata, fieldName) {
          const index = metadata[fieldName];
          if (metadata[index].fullStateOnly) {
            throw new Error(`field "${fieldName}" cannot be both patchOnly and fullStateOnly \u2014 those are the only two delivery channels, so the field would never reach a client.`);
          }
          metadata[index].patchOnly = true;
          pushIndexList(metadata, $patchOnlyFieldIndexes, index);
          pushIndexList(metadata, $fullSyncSkipIndexes, index);
        },
        /**
         * `@deprecated()` bookkeeping: the field keeps its wire index (so peers
         * that still carry it stay compatible) but is excluded from full sync —
         * its accessor may throw — and hidden from `for..in` consumers.
         */
        setDeprecated(metadata, fieldName) {
          const index = metadata[fieldName];
          metadata[index].deprecated = true;
          pushIndexList(metadata, $fullSyncSkipIndexes, index);
          Object.defineProperty(metadata, index, {
            value: metadata[index],
            enumerable: false,
            configurable: true
          });
        },
        setFullStateOnly(metadata, fieldName) {
          const index = metadata[fieldName];
          if (metadata[index].patchOnly) {
            throw new Error(`field "${fieldName}" cannot be both patchOnly and fullStateOnly \u2014 those are the only two delivery channels, so the field would never reach a client.`);
          }
          metadata[index].fullStateOnly = true;
          pushIndexList(metadata, $fullStateOnlyFieldIndexes, index);
        },
        setStream(metadata, fieldName) {
          const index = metadata[fieldName];
          metadata[index].stream = true;
          if (!metadata[$streamFieldIndexes]) {
            Object.defineProperty(metadata, $streamFieldIndexes, {
              value: [],
              enumerable: false,
              configurable: true,
              writable: true
            });
          }
          metadata[$streamFieldIndexes].push(index);
        },
        /**
         * Attach a declaration-scope priority callback to a stream field.
         * Called at schema definition time (via `t.stream(X).priority(fn)` or
         * `@type({ stream: X, priority: fn })`), looked up at stream-attach
         * time to seed the instance's `_stream.priority` slot. The callback
         * signature is `(view: StateView, element: V) => number` — only fires
         * during `encodeView`, broadcast mode emits FIFO regardless.
         */
        setStreamPriority(metadata, fieldName, fn) {
          const index = metadata[fieldName];
          if (!metadata[$streamPriorities]) {
            Object.defineProperty(metadata, $streamPriorities, {
              value: {},
              enumerable: false,
              configurable: true,
              writable: true
            });
          }
          metadata[$streamPriorities][index] = fn;
        },
        getStreamPriority(metadata, index) {
          return metadata?.[$streamPriorities]?.[index];
        },
        /**
         * Install a single field with full encoder wiring: accessor descriptor
         * on the prototype + `metadata[$encoders]` slot for primitives. Shared
         * between `Metadata.setFields` (build path) and
         * `Reflection.makeEncodable` (Reflection upgrade path).
         */
        defineField(target2, metadata, fieldIndex, fieldName, type2) {
          const normalized = getNormalizedType(type2, `${target2.name}.${fieldName}`);
          const { complexTypeKlass, childType } = resolveFieldType(normalized);
          Metadata.addField(metadata, fieldIndex, fieldName, normalized, getPropertyDescriptor(fieldName, fieldIndex, childType, complexTypeKlass));
          if (metadata[$descriptors][fieldName]) {
            Object.defineProperty(target2.prototype, fieldName, metadata[$descriptors][fieldName]);
          }
          if (typeof normalized === "string" || isQuantizedType(normalized)) {
            if (!metadata[$encoders]) {
              Object.defineProperty(metadata, $encoders, {
                value: [],
                enumerable: false,
                configurable: true,
                writable: true
              });
            }
            metadata[$encoders][fieldIndex] = typeof normalized === "string" ? encode[normalized] : makeQuantizedEncoder(normalized.quantized);
          }
        },
        setFields(target2, fields) {
          const constructor = target2.prototype.constructor;
          TypeContext.register(constructor);
          const parentClass = Object.getPrototypeOf(constructor);
          const parentMetadata = parentClass && parentClass[Symbol.metadata];
          const metadata = Metadata.initialize(constructor);
          if (!constructor[$track]) {
            constructor[$track] = Schema[$track];
          }
          if (!constructor[$encoder]) {
            constructor[$encoder] = Schema[$encoder];
          }
          if (!constructor[$decoder]) {
            constructor[$decoder] = Schema[$decoder];
          }
          if (!constructor.prototype.toJSON) {
            constructor.prototype.toJSON = Schema.prototype.toJSON;
          }
          let fieldIndex = metadata[$numFields] ?? (parentMetadata && parentMetadata[$numFields]) ?? -1;
          fieldIndex++;
          if (!metadata[$encoders]) {
            Object.defineProperty(metadata, $encoders, {
              value: parentMetadata?.[$encoders] ? [...parentMetadata[$encoders]] : [],
              enumerable: false,
              configurable: true,
              writable: true
            });
          }
          for (const field in fields) {
            if (metadata[field] !== void 0) {
              throw new Error(`@colyseus/schema: Duplicate '${field}' definition on '${constructor.name || "(anonymous)"}'.`);
            }
            Metadata.defineField(constructor, metadata, fieldIndex, field, fields[field]);
            fieldIndex++;
          }
          return target2;
        },
        isDeprecated(metadata, field) {
          return metadata[field].deprecated === true;
        },
        initialize(constructor) {
          const parentClass = Object.getPrototypeOf(constructor);
          const parentMetadata = parentClass[Symbol.metadata];
          let metadata = constructor[Symbol.metadata] ?? /* @__PURE__ */ Object.create(null);
          if (parentClass !== Schema && metadata === parentMetadata) {
            metadata = /* @__PURE__ */ Object.create(null);
            if (parentMetadata) {
              Object.setPrototypeOf(metadata, parentMetadata);
              Object.defineProperty(metadata, $numFields, {
                value: parentMetadata[$numFields],
                enumerable: false,
                configurable: true,
                writable: true
              });
              if (parentMetadata[$viewFieldIndexes] !== void 0) {
                Object.defineProperty(metadata, $viewFieldIndexes, {
                  value: [...parentMetadata[$viewFieldIndexes]],
                  enumerable: false,
                  configurable: true,
                  writable: true
                });
                Object.defineProperty(metadata, $fieldIndexesByViewTag, {
                  value: { ...parentMetadata[$fieldIndexesByViewTag] },
                  enumerable: false,
                  configurable: true,
                  writable: true
                });
              }
              for (const key of INHERITED_ARRAY_KEYS) {
                const list = parentMetadata[key];
                if (list !== void 0) {
                  Object.defineProperty(metadata, key, {
                    value: [...list],
                    enumerable: false,
                    configurable: true,
                    writable: true
                  });
                }
              }
              Object.defineProperty(metadata, $descriptors, {
                value: { ...parentMetadata[$descriptors] },
                enumerable: false,
                configurable: true,
                writable: true
              });
            }
          }
          Object.defineProperty(constructor, Symbol.metadata, {
            value: metadata,
            writable: false,
            configurable: true
          });
          return metadata;
        },
        isValidInstance(klass) {
          return klass.constructor[Symbol.metadata] && Object.prototype.hasOwnProperty.call(klass.constructor[Symbol.metadata], $numFields);
        },
        getFields(klass) {
          const metadata = klass[Symbol.metadata];
          const fields = {};
          for (let i = 0; i <= metadata[$numFields]; i++) {
            fields[metadata[i].name] = metadata[i].type;
          }
          return fields;
        },
        hasViewTagAtIndex(metadata, index) {
          return metadata?.[$viewFieldIndexes]?.includes(index);
        },
        hasUnreliableAtIndex(metadata, index) {
          return metadata?.[$unreliableFieldIndexes]?.includes(index);
        },
        hasPatchOnlyAtIndex(metadata, index) {
          return metadata?.[$patchOnlyFieldIndexes]?.includes(index);
        },
        hasFullStateOnlyAtIndex(metadata, index) {
          return metadata?.[$fullStateOnlyFieldIndexes]?.includes(index);
        },
        hasStreamAtIndex(metadata, index) {
          return metadata?.[$streamFieldIndexes]?.includes(index);
        }
      };
      _invokeNoCtx$2 = (cb, index, op) => cb(index, op);
      SchemaChangeRecorder = class {
        constructor(numFields) {
          // Bitmask storage for fields 0-31 (low) and 32-63 (high).
          __publicField(this, "dirtyLow", 0);
          __publicField(this, "dirtyHigh", 0);
          // ops[fieldIndex] = OPERATION value. Pre-sized to numFields+1.
          __publicField(this, "ops");
          this.ops = new Uint8Array(Math.max(numFields + 1, 1));
        }
        record(index, op) {
          const prev = this.ops[index];
          if (prev === 0)
            this.ops[index] = op;
          else if (prev === OPERATION.DELETE)
            this.ops[index] = OPERATION.DELETE_AND_ADD;
          else if (prev === OPERATION.ADD && op === OPERATION.DELETE_AND_ADD) {
            this.ops[index] = OPERATION.DELETE_AND_ADD;
          }
          if (index < 32)
            this.dirtyLow |= 1 << index;
          else
            this.dirtyHigh |= 1 << index - 32;
        }
        recordDelete(index, op) {
          this.ops[index] = op;
          if (index < 32)
            this.dirtyLow |= 1 << index;
          else
            this.dirtyHigh |= 1 << index - 32;
        }
        recordRaw(index, op) {
          this.record(index, op);
        }
        operationAt(index) {
          const op = this.ops[index];
          return op === 0 ? void 0 : op;
        }
        setOperationAt(index, op) {
          this.ops[index] = op;
        }
        forEach(cb) {
          this.forEachWithCtx(cb, _invokeNoCtx$2);
        }
        forEachWithCtx(ctx, cb) {
          let low = this.dirtyLow;
          let high = this.dirtyHigh;
          const ops = this.ops;
          while (low !== 0) {
            const bit = low & -low;
            const fieldIndex = 31 - Math.clz32(bit);
            low ^= bit;
            cb(ctx, fieldIndex, ops[fieldIndex]);
          }
          while (high !== 0) {
            const bit = high & -high;
            const fieldIndex = 31 - Math.clz32(bit) + 32;
            high ^= bit;
            cb(ctx, fieldIndex, ops[fieldIndex]);
          }
        }
        size() {
          return popcount32(this.dirtyLow) + popcount32(this.dirtyHigh);
        }
        has() {
          return (this.dirtyLow | this.dirtyHigh) !== 0;
        }
        reset() {
          this.dirtyLow = 0;
          this.dirtyHigh = 0;
          this.ops.fill(0);
        }
      };
      CollectionChangeRecorder = class {
        constructor() {
          __publicField(this, "dirty", /* @__PURE__ */ new Map());
          __publicField(this, "pureOps", []);
        }
        record(index, op) {
          const prev = this.dirty.get(index);
          if (prev === void 0)
            this.dirty.set(index, op);
          else if (prev === OPERATION.DELETE)
            this.dirty.set(index, OPERATION.DELETE_AND_ADD);
          else if (prev === OPERATION.ADD && op === OPERATION.DELETE_AND_ADD) {
            this.dirty.set(index, OPERATION.DELETE_AND_ADD);
          }
        }
        recordDelete(index, op) {
          this.dirty.set(index, op);
        }
        recordRaw(index, op) {
          this.dirty.set(index, op);
        }
        recordPure(op) {
          this.pureOps.push([this.dirty.size, op]);
        }
        operationAt(index) {
          return this.dirty.get(index);
        }
        setOperationAt(index, op) {
          if (this.dirty.has(index))
            this.dirty.set(index, op);
        }
        forEach(cb) {
          this.forEachWithCtx(cb, _invokeNoCtx$2);
        }
        forEachWithCtx(ctx, cb) {
          const pure = this.pureOps;
          if (pure.length > 0) {
            let pureIdx = 0, i = 0;
            for (const [index, op] of this.dirty) {
              while (pureIdx < pure.length && pure[pureIdx][0] <= i) {
                const pureOp = pure[pureIdx++][1];
                cb(ctx, -pureOp, pureOp);
              }
              cb(ctx, index, op);
              i++;
            }
            while (pureIdx < pure.length) {
              const pureOp = pure[pureIdx++][1];
              cb(ctx, -pureOp, pureOp);
            }
          } else {
            for (const [index, op] of this.dirty)
              cb(ctx, index, op);
          }
        }
        size() {
          return this.dirty.size + this.pureOps.length;
        }
        has() {
          return this.dirty.size > 0 || this.pureOps.length > 0;
        }
        reset() {
          this.dirty.clear();
          this.pureOps.length = 0;
        }
        shift(shiftIndex) {
          const dst = /* @__PURE__ */ new Map();
          for (const [idx, val] of this.dirty)
            dst.set(idx + shiftIndex, val);
          this.dirty = dst;
        }
      };
      restageLiveCb = (tree, fieldIndex) => {
        if (tree.isFieldUnreliable(fieldIndex)) {
          tree.ensureUnreliableRecorder().record(fieldIndex, OPERATION.ADD);
        } else {
          tree.record(fieldIndex, OPERATION.ADD);
        }
      };
      _invokeNoCtx$1 = (cb, index) => cb(index);
      _grantVisited = [];
      _wasFiltered = [];
      EDGE_LIVE = 1;
      EDGE_PUBLIC = 2;
      EDGE_SHARES = 4;
      EDGE_SATURATED = EDGE_LIVE | EDGE_PUBLIC | EDGE_SHARES;
      _cascadeRefreshCb = (_parentTree, child, _index) => {
        refreshFilterState(child);
      };
      _invokeNoCtx = (cb, index, op) => cb(index, op);
      IS_FILTERED = 1;
      IS_VISIBILITY_SHARED = 2;
      IS_NEW = 4;
      IS_UNRELIABLE = 8;
      IS_PATCH_ONLY = 16;
      IS_FULL_STATE_ONLY = 32;
      IS_STREAM_COLLECTION = 64;
      NEEDS_RESTAGE = 128;
      PENDING_FILTER_REFRESH = 256;
      PENDING_SHIPPED_BY_FULL_SYNC = 512;
      REATTACHED_CHILD = 1024;
      HAS_OPEN_FIELD = 2048;
      INHERITABLE_FLAGS = IS_PATCH_ONLY | IS_FULL_STATE_ONLY;
      ChangeTree = class {
        constructor(ref, refTarget = ref) {
          __publicField(this, "ref");
          /**
           * Non-Proxy target of `ref` for encoder hot-path reads. For
           * `ArraySchema`, `ref` is the Proxy users interact with; every property
           * access on it runs through the `get` trap (even for symbol keys, which
           * fall through to `Reflect.get` — one extra hop per lookup). The encoder
           * loop reads `[$getByIndex]`, `[$childType]`, `.items`, `.tmpItems` at
           * high frequency during `encode()` / `encodeAll()`; going through
           * `refTarget` skips all of those traps.
           *
           * For non-proxied types (Schema, MapSchema, SetSchema, CollectionSchema,
           * StreamSchema), `refTarget === ref`. Consumers that need the user-
           * facing identity (debug output, callback parents) keep using `ref`.
           */
          __publicField(this, "refTarget");
          __publicField(this, "metadata");
          /**
           * Per-class cache of encoder fn / filter fn / isSchema / metadata /
           * per-field arrays, looked up once at construction. The encode loop reads
           * `tree.encDescriptor` and never touches `ref.constructor` again. See
           * EncodeDescriptor.ts.
           */
          __publicField(this, "encDescriptor");
          __publicField(this, "root");
          // Inline single parent (the common case)
          __publicField(this, "parentRef");
          __publicField(this, "_parentIndex");
          __publicField(this, "extraParents");
          // linked list for 2nd+ parents (rare: instance sharing)
          // Packed boolean flags. See IS_* constants above for bit layout.
          __publicField(this, "flags", IS_NEW);
          // Parent edges under `root`. Lives on the tree, not in a Root map keyed by
          // refId: refIds are never reused, so a map would grow forever (#244).
          __publicField(this, "refCount", 0);
          /**
           * Per-walk visit stamp written by `Encoder.encodeFullSync`'s DFS. A
           * tree is considered "already visited by the current walk" iff
           * `tree._fullSyncGen === ctx.gen` — the encoder bumps its generation
           * counter once per walk, then stamps each tree with that value on
           * first visit; any later encounter of the same tree (shared refs
           * reachable through multiple parents) short-circuits on the equality
           * check instead of recursing again.
           */
          __publicField(this, "_fullSyncGen", 0);
          // Schema vs Collection discriminator. Set once in ctor, never changes —
          // per-tree-stable branch for inline ChangeRecorder dispatch.
          __publicField(this, "_isSchema", false);
          // Inline reliable SchemaChangeRecorder state (valid only if _isSchema).
          __publicField(this, "dirtyLow", 0);
          __publicField(this, "dirtyHigh", 0);
          // Inline ops for Schemas with ≤8 fields (4 op-bytes per number).
          // When `ops` is set (>8 fields), reads/writes go through the Uint8Array.
          __publicField(this, "opsLow", 0);
          __publicField(this, "opsHigh", 0);
          __publicField(this, "ops");
          // Inline reliable CollectionChangeRecorder state (valid only if !_isSchema).
          // `collDirty` is allocated in the ctor. `collPureOps` stays undefined
          // until the first CLEAR/REVERSE (most workloads never hit this).
          __publicField(this, "collDirty");
          __publicField(this, "collPureOps");
          // Lazy-allocated unreliable-channel recorder (rare — opt-in via @unreliable).
          __publicField(this, "unreliableRecorder");
          // When true, mutations on the ref are NOT tracked. See pause/resume/untracked.
          __publicField(this, "paused", false);
          __publicField(this, "changesNode");
          // Root.changes linked-list node
          __publicField(this, "unreliableChangesNode");
          // Root.unreliableChanges linked-list node
          // Per-StateView visibility bitmaps. Bit `(viewId & 31)` in slot
          // `(viewId >> 5)` is set iff the view can see this tree. Replaces
          // per-view WeakSet lookups with direct bitwise ops.
          // Lazy: undefined until the tree participates in any view.
          __publicField(this, "visibleViews");
          // Per-(view, tag) bitmap, indexed by tag. Custom tags only —
          // DEFAULT_VIEW_TAG visibility lives in `visibleViews`. Negative keys
          // `~fieldIndex` hold the views a nested `add()` opened that `@view(N)`
          // field for (see `StateView.isFieldOpen`).
          __publicField(this, "tagViews");
          /**
           * Per-view subscription bitmap — same layout as `visibleViews`. Set by
           * `StateView.subscribe(collection)` to mark the view as persistently
           * interested in this collection's contents. When a new child is
           * attached to a subscribed collection (setParent hook), it's
           * auto-propagated to every subscribed view (force-shipped for
           * Array/Map/Set/Collection; enqueued into per-view pending for
           * streams). Undefined until the first subscribe.
           */
          __publicField(this, "subscribedViews");
          this.ref = ref;
          this.refTarget = refTarget;
          const desc = getEncodeDescriptor(ref);
          this.encDescriptor = desc;
          this.metadata = desc.metadata;
          const isSchema = desc.isSchema;
          this._isSchema = isSchema;
          this.ops = void 0;
          this.collDirty = void 0;
          this.collPureOps = void 0;
          if (isSchema) {
            const numFields = this.metadata?.[$numFields] ?? 0;
            if (numFields > 7)
              this.ops = new Uint8Array(numFields + 1);
          } else {
            this.collDirty = /* @__PURE__ */ new Map();
          }
        }
        /**
         * True when `ref` is an ArraySchema — the only proxied type, so its
         * user-facing identity differs from `refTarget`. Canonical predicate for
         * "is this tree's ref an array" without probing `ref` (which would hit
         * the Proxy trap) — two monomorphic loads on the tree itself.
         */
        get isArray() {
          return this.refTarget !== this.ref;
        }
        // Accessor properties for flags
        get isFiltered() {
          return (this.flags & IS_FILTERED) !== 0;
        }
        set isFiltered(v) {
          this.flags = v ? this.flags | IS_FILTERED : this.flags & ~IS_FILTERED;
        }
        get isVisibilitySharedWithParent() {
          return (this.flags & IS_VISIBILITY_SHARED) !== 0;
        }
        set isVisibilitySharedWithParent(v) {
          this.flags = v ? this.flags | IS_VISIBILITY_SHARED : this.flags & ~IS_VISIBILITY_SHARED;
        }
        get isNew() {
          return (this.flags & IS_NEW) !== 0;
        }
        set isNew(v) {
          this.flags = v ? this.flags | IS_NEW : this.flags & ~IS_NEW;
        }
        get isUnreliable() {
          return (this.flags & IS_UNRELIABLE) !== 0;
        }
        set isUnreliable(v) {
          this.flags = v ? this.flags | IS_UNRELIABLE : this.flags & ~IS_UNRELIABLE;
        }
        get isPatchOnly() {
          return (this.flags & IS_PATCH_ONLY) !== 0;
        }
        set isPatchOnly(v) {
          this.flags = v ? this.flags | IS_PATCH_ONLY : this.flags & ~IS_PATCH_ONLY;
        }
        get isFullStateOnly() {
          return (this.flags & IS_FULL_STATE_ONLY) !== 0;
        }
        set isFullStateOnly(v) {
          this.flags = v ? this.flags | IS_FULL_STATE_ONLY : this.flags & ~IS_FULL_STATE_ONLY;
        }
        get isStreamCollection() {
          return (this.flags & IS_STREAM_COLLECTION) !== 0;
        }
        set isStreamCollection(v) {
          this.flags = v ? this.flags | IS_STREAM_COLLECTION : this.flags & ~IS_STREAM_COLLECTION;
        }
        get needsRestage() {
          return (this.flags & NEEDS_RESTAGE) !== 0;
        }
        set needsRestage(v) {
          this.flags = v ? this.flags | NEEDS_RESTAGE : this.flags & ~NEEDS_RESTAGE;
        }
        // True iff tree inherits `isFiltered` OR its Schema class declares any
        // @view-tagged fields. StateView.addParentOf uses this to decide whether
        // a parent must be included in a view's bootstrap. Reads the class-level
        // "any viewed field" flag that `EncodeDescriptor` precomputes — same
        // pattern as `hasAnyFullStateOnly` / `hasAnyUnreliable` / `hasAnyStream`.
        get hasFilteredFields() {
          return this.isFiltered || this.encDescriptor.hasAnyView;
        }
        ensureUnreliableRecorder() {
          if (this.unreliableRecorder === void 0) {
            this.unreliableRecorder = this._isSchema ? new SchemaChangeRecorder(this.metadata?.[$numFields] ?? 0) : new CollectionChangeRecorder();
          }
          return this.unreliableRecorder;
        }
        isFieldUnreliable(index) {
          const desc = this.encDescriptor;
          if (!desc.hasAnyUnreliable)
            return false;
          if (index < 32)
            return (desc.unreliableBitmask & 1 << index) !== 0;
          return Metadata.hasUnreliableAtIndex(this.metadata, index);
        }
        // @static fields sync once via full-sync; post-init mutations are ignored
        // by the tracker (the value still lives on the instance).
        isFieldFullStateOnly(index) {
          if (this.isFullStateOnly)
            return true;
          const desc = this.encDescriptor;
          if (!desc.hasAnyFullStateOnly)
            return false;
          if (index < 32)
            return (desc.fullStateOnlyBitmask & 1 << index) !== 0;
          return Metadata.hasFullStateOnlyAtIndex(this.metadata, index);
        }
        // `t.stream(...)` collection fields — encoded via per-view priority/budget
        // gate instead of emitting all dirty ADDs in one tick. Class-level short
        // circuit avoids the metadata chase on schemas that carry no stream fields.
        isFieldStream(index) {
          const desc = this.encDescriptor;
          if (!desc.hasAnyStream)
            return false;
          if (index < 32)
            return (desc.streamBitmask & 1 << index) !== 0;
          return Metadata.hasStreamAtIndex(this.metadata, index);
        }
        // ────────────────────────────────────────────────────────────────────
        // Inline ChangeRecorder implementation. Each method branches once on
        // `_isSchema` (per-tree-stable → predictable branch). Kills one
        // CollectionChangeRecorder+Map allocation per Collection tree.
        // ────────────────────────────────────────────────────────────────────
        // Schema-only helpers that own all inline-vs-array dispatch.
        _opAt(index) {
          const ops = this.ops;
          if (ops !== void 0)
            return ops[index];
          const shift = (index & 3) << 3;
          return index < 4 ? this.opsLow >>> shift & 255 : this.opsHigh >>> shift & 255;
        }
        _opPut(index, op) {
          const ops = this.ops;
          if (ops !== void 0) {
            ops[index] = op;
            return;
          }
          const shift = (index & 3) << 3;
          const mask = ~(255 << shift);
          if (index < 4)
            this.opsLow = this.opsLow & mask | op << shift;
          else
            this.opsHigh = this.opsHigh & mask | op << shift;
        }
        _markDirty(index) {
          if (index < 32)
            this.dirtyLow |= 1 << index;
          else
            this.dirtyHigh |= 1 << index - 32;
        }
        record(index, op) {
          if (this._isSchema) {
            const prev = this._opAt(index);
            if (prev === 0)
              this._opPut(index, op);
            else if (prev === OPERATION.DELETE)
              this._opPut(index, OPERATION.DELETE_AND_ADD);
            else if (prev === OPERATION.ADD && op === OPERATION.DELETE_AND_ADD) {
              this._opPut(index, OPERATION.DELETE_AND_ADD);
            }
            this._markDirty(index);
          } else {
            const dirty = this.collDirty;
            const prev = dirty.get(index);
            let finalOp;
            if (prev === void 0)
              finalOp = op;
            else if (prev === OPERATION.DELETE)
              finalOp = OPERATION.DELETE_AND_ADD;
            else if (prev === OPERATION.ADD && op === OPERATION.DELETE_AND_ADD)
              finalOp = OPERATION.DELETE_AND_ADD;
            else if (prev === OPERATION.REPLACE && op === OPERATION.ADD && !this.isArray)
              finalOp = OPERATION.ADD;
            else
              finalOp = prev;
            dirty.set(index, finalOp);
          }
        }
        recordDelete(index, op) {
          if (this._isSchema) {
            this._opPut(index, op);
            this._markDirty(index);
          } else {
            this.collDirty.set(index, op);
          }
        }
        recordRaw(index, op) {
          if (this._isSchema) {
            this._opPut(index, op);
            this._markDirty(index);
          } else {
            this.collDirty.set(index, op);
          }
        }
        recordPure(op) {
          if (this._isSchema) {
            throw new Error("ChangeTree (Schema): pure operations are not supported");
          }
          (this.collPureOps ?? (this.collPureOps = [])).push([this.collDirty.size, op]);
        }
        operationAt(index) {
          if (this._isSchema) {
            const op = this._opAt(index);
            return op === 0 ? void 0 : op;
          }
          return this.collDirty.get(index);
        }
        setOperationAt(index, op) {
          if (this._isSchema) {
            this._opPut(index, op);
          } else {
            const dirty = this.collDirty;
            if (dirty.has(index))
              dirty.set(index, op);
          }
        }
        // Cold-path delegate: all `forEach` callers are debug/dump utilities
        // (Schema.ts debug output, utils.ts change dump, discardAll in tests).
        // The hot encode loop uses `forEachWithCtx` directly. See ChangeRecorder.ts
        // for the same adapter pattern.
        forEach(cb) {
          this.forEachWithCtx(cb, _invokeNoCtx);
        }
        forEachWithCtx(ctx, cb) {
          if (this._isSchema) {
            let low = this.dirtyLow;
            let high = this.dirtyHigh;
            const ops = this.ops;
            if (ops !== void 0) {
              while (low !== 0) {
                const bit = low & -low;
                const fieldIndex = 31 - Math.clz32(bit);
                low ^= bit;
                cb(ctx, fieldIndex, ops[fieldIndex]);
              }
              while (high !== 0) {
                const bit = high & -high;
                const fieldIndex = 31 - Math.clz32(bit) + 32;
                high ^= bit;
                cb(ctx, fieldIndex, ops[fieldIndex]);
              }
            } else {
              const ol = this.opsLow;
              const oh = this.opsHigh;
              while (low !== 0) {
                const bit = low & -low;
                const fieldIndex = 31 - Math.clz32(bit);
                low ^= bit;
                cb(ctx, fieldIndex, readInlineOpByte(ol, oh, fieldIndex));
              }
            }
            return;
          }
          const dirty = this.collDirty;
          const pure = this.collPureOps;
          if (pure !== void 0 && pure.length > 0) {
            let pureIdx = 0, i = 0;
            for (const [index, op] of dirty) {
              while (pureIdx < pure.length && pure[pureIdx][0] <= i) {
                const pureOp = pure[pureIdx++][1];
                cb(ctx, -pureOp, pureOp);
              }
              cb(ctx, index, op);
              i++;
            }
            while (pureIdx < pure.length) {
              const pureOp = pure[pureIdx++][1];
              cb(ctx, -pureOp, pureOp);
            }
          } else {
            for (const [index, op] of dirty)
              cb(ctx, index, op);
          }
        }
        size() {
          if (this._isSchema)
            return popcount32(this.dirtyLow) + popcount32(this.dirtyHigh);
          return this.collDirty.size + (this.collPureOps?.length ?? 0);
        }
        has() {
          if (this._isSchema)
            return (this.dirtyLow | this.dirtyHigh) !== 0;
          return this.collDirty.size > 0 || this.collPureOps !== void 0 && this.collPureOps.length > 0;
        }
        reset() {
          if (this._isSchema) {
            this.dirtyLow = 0;
            this.dirtyHigh = 0;
            if (this.ops !== void 0)
              this.ops.fill(0);
            else {
              this.opsLow = 0;
              this.opsHigh = 0;
            }
            return;
          }
          this.collDirty.clear();
          if (this.collPureOps !== void 0)
            this.collPureOps.length = 0;
          this.flags &= ~PENDING_SHIPPED_BY_FULL_SYNC;
        }
        /**
         * Full reset to construction defaults so the owning ref can be returned to
         * a pool and reused for a different logical entity (see encoder/Pool.ts +
         * Schema.reset). Unlike `reset()` / `endEncode()` (which only clear the
         * dirty bucket for the next encode), this also drops parent links, queue
         * nodes and per-view bitmaps, and re-arms IS_NEW.
         *
         * Precondition: the tree must already be detached from the encoder
         * (`root === undefined`) — i.e. the ref was removed from its parent
         * collection/field, which `Root.remove` does before this runs.
         */
        recycle() {
          if (this.root !== void 0) {
            throw new Error(`@colyseus/schema: cannot recycle an attached ChangeTree (${this.ref?.constructor?.name}). Remove the instance from its parent collection before releasing it to a pool.`);
          }
          this.reset();
          this.unreliableRecorder?.reset();
          this.flags = IS_NEW | NEEDS_RESTAGE;
          this._fullSyncGen = 0;
          this.parentRef = void 0;
          this._parentIndex = void 0;
          this.extraParents = void 0;
          this.changesNode = void 0;
          this.unreliableChangesNode = void 0;
          this.paused = false;
          this.visibleViews = void 0;
          this.tagViews = void 0;
          this.subscribedViews = void 0;
        }
        /**
         * ArraySchema insert (unshift / splice with more inserts than deletes):
         * re-key pending ops at or above `at` by `+count`, then record ADDs for
         * the new items at indexes `at..at+count-1`.
         *
         * The rebuilt map's insertion order IS the wire order:
         *   1. ops below `at` — the insert doesn't move them, and an insert of
         *      their own must still be applied before this one (ascending);
         *   2. the new ADDs, ascending — the decoder splice-inserts each one,
         *      which only works lowest-index-first;
         *   3. the re-keyed ops, in their original relative order — their
         *      indexes now address the post-insert layout.
         * See ArraySchema#$setAt.
         */
        insertAt(at, count) {
          if (this._isSchema)
            throw new Error("ChangeTree (Schema): insertAt is not supported");
          const src2 = this.collDirty;
          const dst = /* @__PURE__ */ new Map();
          const track = !this.paused && !this.isFullStateOnly;
          if (at > 0) {
            for (const [idx, val] of src2)
              if (idx < at)
                dst.set(idx, val);
          }
          if (track) {
            for (let i = 0; i < count; i++)
              dst.set(at + i, OPERATION.ADD);
          }
          for (const [idx, val] of src2)
            if (idx >= at)
              dst.set(idx + count, val);
          this.collDirty = dst;
          if (track)
            this.root?.enqueueChangeTree(this);
        }
        /**
         * Inverse of `insertAt`: the wire slots in `[at, at+count)` never existed.
         * Drop their pending ops and re-key everything above them down by `count`,
         * preserving relative order exactly as `insertAt` does for the entries it
         * shifts up.
         *
         * Reached only through `ArraySchema.$cancelAdd`, after `ChangeTree.delete`
         * has already enqueued this tree and released the element's refCount — so
         * no enqueue here, and no `paused`/`isFullStateOnly` handling: neither can
         * have put an ADD in `collDirty` (`_routeAndRecord` returns early), and
         * the caller only cancels a pending ADD. `collPureOps` is left alone for
         * the same reason `insertAt` leaves it: a CLEAR/REVERSE resets the bucket
         * first (`ArraySchema.clear` → `discard()`).
         */
        removeAt(at, count) {
          if (this._isSchema)
            throw new Error("ChangeTree (Schema): removeAt is not supported");
          const src2 = this.collDirty;
          const end = at + count;
          let needsShift = false;
          for (const idx of src2.keys()) {
            if (idx >= end) {
              needsShift = true;
              break;
            }
          }
          if (!needsShift) {
            for (let i = at; i < end; i++)
              src2.delete(i);
            return;
          }
          const dst = /* @__PURE__ */ new Map();
          for (const [idx, val] of src2) {
            if (idx < at)
              dst.set(idx, val);
            else if (idx >= end)
              dst.set(idx - count, val);
          }
          this.collDirty = dst;
        }
        // Tree attachment + child iteration — see ./changeTree/treeAttachment.ts.
        setRoot(root) {
          setRoot(this, root);
        }
        setParent(parent, root, parentIndex) {
          return setParent(this, parent, root, parentIndex);
        }
        forEachChild(cb) {
          forEachChild(this, cb);
        }
        forEachChildWithCtx(ctx, cb) {
          forEachChildWithCtx(this, ctx, cb);
        }
        forEachLive(cb) {
          forEachLive(this, cb);
        }
        forEachLiveWithCtx(ctx, cb) {
          forEachLiveWithCtx(this, ctx, cb);
        }
        operation(op) {
          if (this.paused || this.isFullStateOnly)
            return;
          this.recordPure(op);
          this.root?.enqueueChangeTree(this);
        }
        /**
         * Route a field-level mutation to the reliable or unreliable channel
         * and enqueue into the matching queue. Shared by `change` and
         * `indexedOperation`; `raw=true` bypasses DELETE→ADD merge
         * (ArraySchema positional writes), `raw=false` merges inside `record`.
         *
         * Note: record() on both channels handles DELETE→ADD merge internally,
         * so callers do not need to pre-compute the merged op.
         *
         * `@unreliable` is decoration-time-validated to apply only to primitive
         * fields (see annotations.ts), so the per-field unreliable flag here
         * always means "primitive value updates" — the structural-ADD-routes-
         * reliable footgun for ref-type fields can't reach this code path.
         *
         * `!isNew` holds an `@unreliable` field on the RELIABLE channel until this
         * tree's own ADD has shipped there. A decoder can only apply a field write
         * to a ref it already knows, so a value emitted before the ADD is dropped —
         * permanently, if the field is never written again. `isNew` clears in
         * `endEncode()`, i.e. after a reliable pass, and recording reliably is
         * itself what enqueues the tree for that pass; the state is self-clearing
         * and no tree can be stranded on the wrong channel. Mirrors `encodeAll`,
         * which has always seeded these fields for late joiners.
         *
         * Ordering matters: `isFieldUnreliable` short-circuits on the class-level
         * `hasAnyUnreliable`, so schemas without the modifier never read `flags`.
         */
        _routeAndRecord(index, op, raw) {
          if (this.paused || this.isFieldFullStateOnly(index))
            return;
          if (this.isFieldUnreliable(index) && !this.isNew) {
            const r = this.ensureUnreliableRecorder();
            if (raw)
              r.recordRaw(index, op);
            else
              r.record(index, op);
            this.root?.enqueueUnreliable(this);
            return;
          }
          if (raw)
            this.recordRaw(index, op);
          else
            this.record(index, op);
          this.root?.enqueueChangeTree(this);
        }
        change(index, operation = OPERATION.ADD) {
          this._routeAndRecord(index, operation, false);
        }
        indexedOperation(index, operation) {
          this._routeAndRecord(index, operation, true);
        }
        getChange(index) {
          return this.operationAt(index);
        }
        // ────────────────────────────────────────────────────────────────────
        // Change-tracking control API
        // ────────────────────────────────────────────────────────────────────
        pause() {
          this.paused = true;
        }
        resume() {
          this.paused = false;
        }
        untracked(fn) {
          const wasPaused = this.paused;
          this.paused = true;
          try {
            return fn();
          } finally {
            this.paused = wasPaused;
          }
        }
        // Manually mark a field dirty for the next encode(). Useful after a
        // paused mutation or a nested mutation that bypassed the setter.
        markDirty(index, operation = OPERATION.ADD) {
          const wasPaused = this.paused;
          this.paused = false;
          try {
            this.change(index, operation);
          } finally {
            this.paused = wasPaused;
          }
        }
        // used during `.encode()` — `isEncodeAll` is only consumed by ArraySchema.
        // Reads via `refTarget` so ArraySchema's Proxy trap is bypassed on the
        // hot per-field encode path.
        getValue(index, isEncodeAll = false) {
          return this.refTarget[$getByIndex](index, isEncodeAll);
        }
        delete(index, operation) {
          if (index === void 0) {
            try {
              throw new Error(`@colyseus/schema ${this.ref.constructor.name}: trying to delete non-existing index '${index}'`);
            } catch (e) {
              console.warn(e);
            }
            return;
          }
          if (this.paused || this.isFieldFullStateOnly(index))
            return this.getValue(index);
          const unreliable2 = this.isFieldUnreliable(index) && !this.isNew;
          if (unreliable2)
            this.ensureUnreliableRecorder().recordDelete(index, operation ?? OPERATION.DELETE);
          else
            this.recordDelete(index, operation ?? OPERATION.DELETE);
          const previousValue = this.getValue(index);
          if (previousValue && previousValue[$changes])
            this.root?.remove(previousValue[$changes]);
          if (unreliable2)
            this.root?.enqueueUnreliable(this);
          else
            this.root?.enqueueChangeTree(this);
          return previousValue;
        }
        // Clear the reliable dirty bucket after a reliable encode pass.
        endEncode() {
          this.reset();
          this.changesNode = void 0;
          if (!this._isSchema)
            this.refTarget[$onEncodeEnd]?.();
          this.isNew = false;
        }
        // Clear the unreliable dirty bucket after an unreliable encode pass.
        endEncodeUnreliable() {
          this.unreliableRecorder?.reset();
          this.unreliableChangesNode = void 0;
          if (!this._isSchema)
            this.refTarget[$onEncodeEnd]?.();
        }
        discard() {
          if (!this._isSchema)
            this.refTarget[$onEncodeEnd]?.();
          this.reset();
          this.unreliableRecorder?.reset();
        }
        // Recursively discard all changes on this + child structures. Tests only.
        discardAll() {
          const discardChild = (index) => {
            if (index < 0)
              return;
            const value = this.getValue(index);
            if (value && value[$changes])
              value[$changes].discardAll();
          };
          this.forEach(discardChild);
          this.unreliableRecorder?.forEach(discardChild);
          this.discard();
        }
        get changed() {
          return this.has() || (this.unreliableRecorder?.has() ?? false);
        }
        // ────────────────────────────────────────────────────────────────────
        // Parent chain — implementations in ./changeTree/parentChain.ts.
        // ────────────────────────────────────────────────────────────────────
        /** Immediate parent (primary). See `extraParents` for the 2nd+ chain. */
        get parent() {
          return this.parentRef;
        }
        get parentIndex() {
          return this._parentIndex;
        }
        addParent(parent, index) {
          return addParent(this, parent, index);
        }
        /** Re-point an existing parent's cached index after the parent reindexed. */
        setParentIndex(parent, index) {
          setParentIndex(this, parent, index);
        }
        /** @returns true if parent was found and removed */
        removeParent(parent = this.parent) {
          return removeParent(this, parent);
        }
        findParent(predicate) {
          return findParent(this, predicate);
        }
        hasParent(predicate) {
          return hasParent(this, predicate);
        }
        /** Wire index this tree holds inside `parent`, or undefined if not a parent. */
        indexInParent(parent) {
          return indexInParent(this, parent);
        }
        getAllParents() {
          return getAllParents(this);
        }
      };
      UntrackedChangeTree = class {
        constructor(ref) {
          __publicField(this, "ref");
          // Mirror the subset of ChangeTree state that decoder-path readers touch.
          // Everything else is deliberately undefined (matches the shape of a
          // freshly-constructed tree that never participated in a Root).
          __publicField(this, "root");
          __publicField(this, "parentRef");
          __publicField(this, "paused", false);
          __publicField(this, "isNew", false);
          __publicField(this, "flags", 0);
          this.ref = ref;
        }
        // Mutation surface — all no-ops.
        change() {
        }
        delete() {
        }
        indexedOperation() {
        }
        operation() {
        }
        setParent() {
          return false;
        }
        addParent() {
          return false;
        }
        setParentIndex() {
        }
        removeParent() {
          return false;
        }
        getChange() {
          return 0;
        }
        discard() {
        }
        discardAll() {
        }
        pause() {
        }
        resume() {
        }
        untracked(fn) {
          return fn();
        }
        markDirty() {
        }
        // Tree-walk surface. Mirrors `treeAttachment.forEachChild` so debug tools
        // and `ArraySchema.clear()` can still descend from a tracked root into
        // decoder-built subtrees and read each child's `$changes` (which is
        // itself an UntrackedChangeTree carrying the right `ref`).
        forEachChild(callback) {
          const ref = this.ref;
          if (ref[$childType]) {
            if (typeof ref[$childType] !== "string") {
              for (const [key, value] of ref.entries()) {
                if (!value)
                  continue;
                callback(value[$changes], ref._collectionIndexes?.[key] ?? key);
              }
            }
            return;
          }
          const ctor = ref.constructor;
          const metadata = ctor?.[Symbol.metadata];
          if (!metadata)
            return;
          const refFieldIndexes = metadata[$refTypeFieldIndexes] ?? [];
          for (let i = 0; i < refFieldIndexes.length; i++) {
            const index = refFieldIndexes[i];
            const value = ref[metadata[index].name];
            if (!value)
              continue;
            callback(value[$changes], index);
          }
        }
        forEachChildWithCtx(ctx, callback) {
          this.forEachChild((change, at) => callback(ctx, change, at));
        }
        forEachLive() {
        }
        forEachLiveWithCtx() {
        }
        forEach() {
        }
      };
      encodeSchemaOperation = function(encoder, bytes, changeTree, index, operation, it, _, __) {
        const opByte = (index | operation) & 255;
        if (opByte === TYPE_ID && encoder.untypedRefEnd === it.offset) {
          bytes[it.offset++] = TYPE_ID;
          encode.number(bytes, encoder.untypedRefTypeId, it);
        }
        bytes[it.offset++] = opByte;
        if (operation === OPERATION.DELETE) {
          return;
        }
        const desc = changeTree.encDescriptor;
        const ref = changeTree.ref;
        const value = ref[$values][index] ?? ref[desc.names[index]];
        encodeValue(encoder, bytes, desc.types[index], value, operation, it, desc.encoders[index]);
      };
      encodeMapEntry = function(encoder, bytes, changeTree, index, operation, it) {
        bytes[it.offset++] = operation & 255;
        encode.number(bytes, index, it);
        if (operation === OPERATION.DELETE)
          return;
        const ref = changeTree.ref;
        if ((operation & OPERATION.ADD) === OPERATION.ADD) {
          const dynamicIndex = ref["$indexes"].get(index);
          encode.string(bytes, dynamicIndex, it);
        }
        encodeValue(encoder, bytes, ref[$childType], ref[$getByIndex](index), operation, it);
      };
      encodeIndexedEntry = function(encoder, bytes, changeTree, index, operation, it) {
        bytes[it.offset++] = operation & 255;
        encode.number(bytes, index, it);
        if (operation === OPERATION.DELETE)
          return;
        const ref = changeTree.ref;
        encodeValue(encoder, bytes, ref[$childType], ref[$getByIndex](index), operation, it);
      };
      encodeKeyValueOperation = function(encoder, bytes, changeTree, index, operation, it) {
        const ref = changeTree.ref;
        if ((operation & OPERATION.ADD) === OPERATION.ADD && typeof ref["set"] === "function") {
          encodeMapEntry(encoder, bytes, changeTree, index, operation, it);
        } else {
          encodeIndexedEntry(encoder, bytes, changeTree, index, operation, it);
        }
      };
      encodeArray = function(encoder, bytes, changeTree, field, operation, it, isEncodeAll, hasView) {
        const ref = changeTree.refTarget;
        const type2 = ref[$childType];
        const isSchemaChild = typeof type2 !== "string";
        const useOperationByRefId = hasView && changeTree.isFiltered && isSchemaChild;
        let refOrIndex;
        if (useOperationByRefId) {
          const item = operation === OPERATION.DELETE ? deletedArrayItem(ref, field) : ref.tmpItems[field];
          if (!item) {
            return;
          }
          refOrIndex = item[$refId];
          if (operation === OPERATION.DELETE) {
            operation = OPERATION.DELETE_BY_REFID;
          } else if ((operation & OPERATION.ADD) === OPERATION.ADD) {
            operation = OPERATION.ADD_BY_REFID;
          } else {
            return;
          }
        } else if (operation === OPERATION.DELETE && isSchemaChild) {
          const item = deletedArrayItem(ref, field);
          if (!item) {
            return;
          }
          if ((changeTree.flags & REATTACHED_CHILD) !== 0 && item[$changes].root !== void 0 && hasEarlierCopy(ref, item, field)) {
            refOrIndex = field;
          } else {
            refOrIndex = item[$refId];
            operation = OPERATION.DELETE_BY_REFID;
          }
        } else {
          refOrIndex = field;
        }
        bytes[it.offset++] = operation & 255;
        encode.number(bytes, refOrIndex, it);
        if (operation === OPERATION.DELETE || operation === OPERATION.DELETE_BY_REFID) {
          return;
        }
        const value = ref[$getByIndex](field, isEncodeAll);
        encodeValue(encoder, bytes, type2, value, operation, it);
      };
      DEFINITION_MISMATCH = -1;
      CollectionKind = {
        Map: 1,
        Array: 2,
        Set: 3,
        Collection: 4,
        Stream: 5
      };
      decodeSchemaOperation = function(decoder2, bytes, it, ref, allChanges) {
        const first_byte = bytes[it.offset++];
        const metadata = ref.constructor[Symbol.metadata];
        const operation = first_byte >> 6 << 6;
        const index = first_byte % (operation || 255);
        const field = metadata[index];
        if (field === void 0) {
          if (decoder2.strict) {
            throw new Error(`@colyseus/schema: field not defined at index ${index} on '${ref.constructor.name}'`);
          }
          console.warn("@colyseus/schema: field not defined at", { index, ref: ref.constructor.name, metadata });
          return DEFINITION_MISMATCH;
        }
        const isDeprecated = field.deprecated === true;
        const previousValue = isDeprecated ? void 0 : ref[$getByIndex](index);
        const value = decodeValue(decoder2, operation, ref, index, previousValue, field.type, bytes, it, allChanges);
        if (isDeprecated) {
          return;
        }
        if (value !== null && value !== void 0) {
          ref[field.name] = value;
        }
        if (previousValue !== value) {
          allChanges?.push({
            ref,
            refId: decoder2.currentRefId,
            op: operation,
            field: field.name,
            value,
            previousValue
          });
        }
      };
      decodeKeyValueOperation = function(decoder2, bytes, it, ref, allChanges) {
        const tgt = ref[$proxyTarget] ?? ref;
        const operation = bytes[it.offset++];
        if (operation === OPERATION.CLEAR) {
          decoder2.removeChildRefs(tgt, allChanges);
          tgt.clear();
          return;
        }
        const index = decode.number(bytes, it);
        const type2 = tgt[$childType];
        const kind = tgt.constructor.COLLECTION_KIND;
        let dynamicIndex;
        if ((operation & OPERATION.ADD) === OPERATION.ADD) {
          if (kind === CollectionKind.Map) {
            dynamicIndex = decode.string(bytes, it);
            tgt.setIndex(index, dynamicIndex);
          } else {
            dynamicIndex = index;
          }
        } else {
          dynamicIndex = tgt.getIndex(index);
        }
        const previousValue = tgt[$getByIndex](index);
        const value = decodeValue(decoder2, operation, ref, index, previousValue, type2, bytes, it, allChanges);
        if (decoder2.resyncVisited !== null) {
          resyncTouchEntry(decoder2, ref, operation, dynamicIndex, previousValue, value, allChanges);
        }
        if (value !== null && value !== void 0) {
          switch (kind) {
            case CollectionKind.Map:
              tgt.$items.set(dynamicIndex, value);
              break;
            case CollectionKind.Array:
              tgt.$setAt(index, value, decoder2.resyncVisited !== null && operation === OPERATION.ADD ? OPERATION.REPLACE : operation);
              break;
            // SetSchema / CollectionSchema / StreamSchema — use the wire-
            // index we decoded above so server/client `$items` stay in sync
            // regardless of duplicate emission (e.g. a bootstrap that walks
            // both `encodeAll` and the shared recorder emits the same ADD
            // op twice). Previous implementation called `ref.add(value)`
            // and let the decoder-side `$refId++` allocate a new index per
            // call — which for CollectionSchema (no value-dedup) turned
            // duplicate wire ADDs into duplicate client-side entries.
            case CollectionKind.Set:
            case CollectionKind.Collection:
            case CollectionKind.Stream:
              if (!tgt.$items.has(index)) {
                tgt.$items.set(index, value);
                if (typeof tgt.$refId === "number" && index >= tgt.$refId) {
                  tgt.$refId = index + 1;
                }
              }
              break;
            default:
              console.warn(`@colyseus/schema: missing COLLECTION_KIND on ${tgt.constructor?.name} \u2014 item at index ${index} was not stored.`);
              break;
          }
        }
        if (previousValue !== value) {
          allChanges?.push({
            ref,
            refId: decoder2.currentRefId,
            op: operation,
            dynamicIndex,
            value,
            previousValue
          });
        }
      };
      decodeArray = function(decoder2, bytes, it, ref, allChanges) {
        const tgt = ref[$proxyTarget] ?? ref;
        let operation = bytes[it.offset++];
        let index;
        if (operation === OPERATION.CLEAR) {
          decoder2.removeChildRefs(tgt, allChanges);
          tgt.clear();
          return;
        } else if (operation === OPERATION.REVERSE) {
          tgt.items.reverse();
          return;
        } else if (operation === OPERATION.DELETE_BY_REFID) {
          const refId = decode.number(bytes, it);
          const previousValue2 = decoder2.root.refs.get(refId);
          if (previousValue2 === void 0) {
            return;
          }
          decoder2.root.removeRef(refId);
          index = tgt.findIndex((value2) => value2 === previousValue2);
          if (index === -1) {
            return;
          }
          tgt[$deleteByIndex](index);
          allChanges?.push({
            ref,
            refId: decoder2.currentRefId,
            op: OPERATION.DELETE,
            dynamicIndex: index,
            value: void 0,
            previousValue: previousValue2
          });
          return;
        } else if (operation === OPERATION.ADD_BY_REFID) {
          const refId = decode.number(bytes, it);
          const itemByRefId = decoder2.root.refs.get(refId);
          if (itemByRefId) {
            index = tgt.findIndex((value2) => value2 === itemByRefId);
          }
          if (index === -1 || index === void 0) {
            index = tgt.length;
          }
        } else {
          index = decode.number(bytes, it);
        }
        const type2 = tgt[$childType];
        let dynamicIndex = index;
        const previousValue = tgt.items[index];
        const value = decodeValue(decoder2, operation, ref, index, previousValue, type2, bytes, it, allChanges);
        if (decoder2.resyncVisited !== null) {
          resyncTouchEntry(decoder2, ref, operation, index, previousValue, value, allChanges);
        }
        if (value !== null && value !== void 0 && value !== previousValue) {
          tgt.$setAt(index, value, decoder2.resyncVisited !== null && operation === OPERATION.ADD ? OPERATION.REPLACE : operation);
        }
        if (previousValue !== value) {
          allChanges?.push({
            ref,
            refId: decoder2.currentRefId,
            op: operation,
            dynamicIndex,
            value,
            previousValue
          });
        }
      };
      EncodeSchemaError = class extends Error {
      };
      DEFAULT_SORT = (a, b) => {
        const A = a.toString();
        const B = b.toString();
        if (A < B)
          return -1;
        else if (A > B)
          return 1;
        else
          return 0;
      };
      ARRAY_PROXY_HANDLER = {
        get: (obj, prop) => {
          if (isIndexKey(prop)) {
            return obj.items[prop];
          }
          return Reflect.get(obj, prop);
        },
        set: (obj, key, setValue) => {
          if (isIndexKey(key)) {
            if (setValue === void 0 || setValue === null) {
              const index = Number(key);
              if (index < obj.items.length) {
                obj.splice(index, 1);
              }
            } else {
              let wireIndex;
              if (setValue[$changes]) {
                assertInstanceType(setValue, obj[$childType], obj, key);
                const previousValue = obj.items[key];
                if (!obj.isMovingItems) {
                  wireIndex = obj.$changeAt(Number(key), setValue);
                } else {
                  wireIndex = obj.$wireIndex(Number(key));
                  if (previousValue !== void 0) {
                    if (setValue[$changes].isNew) {
                      obj[$changes].indexedOperation(wireIndex, OPERATION.MOVE_AND_ADD);
                    } else {
                      if ((obj[$changes].getChange(wireIndex) & OPERATION.DELETE) === OPERATION.DELETE) {
                        obj[$changes].indexedOperation(wireIndex, OPERATION.DELETE_AND_MOVE);
                      } else {
                        obj[$changes].indexedOperation(wireIndex, OPERATION.MOVE);
                      }
                    }
                  } else if (setValue[$changes].isNew) {
                    obj[$changes].indexedOperation(wireIndex, OPERATION.ADD);
                  }
                  setValue[$changes].setParent(obj, obj[$changes].root, wireIndex);
                }
                if (previousValue !== void 0) {
                  previousValue[$changes].root?.remove(previousValue[$changes]);
                }
              } else {
                wireIndex = obj.$changeAt(Number(key), setValue);
              }
              obj.items[key] = setValue;
              if (wireIndex !== void 0) {
                obj.tmpItems[wireIndex] = setValue;
              }
            }
            return true;
          }
          return Reflect.set(obj, key, setValue);
        },
        deleteProperty: (obj, prop) => {
          delete obj[prop];
          return true;
        },
        has: (obj, key) => {
          if (isIndexKey(key)) {
            return Reflect.has(obj.items, key);
          }
          return Reflect.has(obj, key);
        }
      };
      _ArraySchema = class _ArraySchema {
        constructor(...items) {
          __publicField(this, _g2);
          __publicField(this, _f);
          __publicField(this, _e);
          __publicField(this, _d);
          __publicField(this, "items", []);
          __publicField(this, "tmpItems", []);
          __publicField(this, "deletedIndexes", []);
          /**
           * Encoder-only, Schema children only. Aligned with `tmpItems`: the element
           * the client holds at each wire slot whose `tmpItems` value was overwritten
           * this tick (splice-replace, index write). A later delete of the slot must
           * name the client's element — `tmpItems` would name the replacement, which
           * the client never received (issue #246). Lazily allocated; dropped at
           * `$onEncodeEnd`.
           */
          __publicField(this, "replacedItems");
          __publicField(this, "isMovingItems", false);
          /** Decode-side: `items` has holes (delete or gap-write) — `$onDecodeEnd` must compact. */
          __publicField(this, "_needsCompaction", false);
          // WORKAROUND for compatibility
          // - TypeScript 4 defines @@unscopables as a function
          // - TypeScript 5 defines @@unscopables as an object
          __publicField(this, _a);
          this[$childType] = void 0;
          this[$proxyTarget] = this;
          const proxy = new Proxy(this, ARRAY_PROXY_HANDLER);
          Object.defineProperty(this, $changes, {
            value: new ChangeTree(proxy, this),
            enumerable: false,
            writable: true
          });
          if (items.length > 0) {
            this.push(...items);
          }
          return proxy;
        }
        /**
         * Determine if a property must be filtered.
         * - If returns false, the property is NOT going to be encoded.
         * - If returns true, the property is going to be encoded.
         *
         * Encoding with "filters" happens in two steps:
         * - First, the encoder iterates over all "not owned" properties and encodes them.
         * - Then, the encoder iterates over all "owned" properties per instance and encodes them.
         */
        static [(_g2 = $changes, _f = $refId, _e = $proxyTarget, _d = $childType, _c = $encoder, _b = $decoder, $filter)](ref, index, view2) {
          if (!view2)
            return true;
          const self2 = ref[$proxyTarget] ?? ref;
          return typeof self2[$childType] === "string" || view2.isChangeTreeVisible(self2["tmpItems"][index]?.[$changes]);
        }
        static is(type2) {
          return (
            // type format: ["string"]
            Array.isArray(type2) || // type format: { array: "string" }
            type2["array"] !== void 0
          );
        }
        static from(iterable) {
          return new _ArraySchema(...Array.from(iterable));
        }
        /**
         * Decoder-side factory. Skips the `ChangeTree` allocation and
         * replicates the class-field initializers by hand (since `Object.create`
         * bypasses them). Must stay in sync with the class-field declarations
         * and the constructor body above.
         *
         * Pass the Proxy to `installUntrackedChangeTree` as the public identity
         * so children set their parent to the Proxy, not the raw target.
         */
        static initializeForDecoder() {
          const self2 = Object.create(_ArraySchema.prototype);
          self2.items = [];
          self2.isMovingItems = false;
          self2._needsCompaction = false;
          self2[$childType] = void 0;
          self2[$proxyTarget] = self2;
          const proxy = new Proxy(self2, ARRAY_PROXY_HANDLER);
          installUntrackedChangeTree(self2, proxy);
          return proxy;
        }
        set length(newLength) {
          if (newLength === 0) {
            this.clear();
          } else if (newLength < this.items.length) {
            this.splice(newLength, this.length - newLength);
          } else {
            console.warn("ArraySchema: can't set .length to a higher value than its length.");
          }
        }
        get length() {
          return this.items.length;
        }
        // ────── Change tracking control (same API as Schema) ──────
        pauseTracking() {
          this[$changes].pause();
        }
        resumeTracking() {
          this[$changes].resume();
        }
        untracked(fn) {
          return this[$changes].untracked(fn);
        }
        get isTrackingPaused() {
          return this[$changes].paused;
        }
        push(...values) {
          const self2 = this[$proxyTarget];
          const items = self2.items;
          const tmpItems = self2.tmpItems;
          const changeTree = self2[$changes];
          const childType = self2[$childType];
          let length = tmpItems.length;
          for (let i = 0, l = values.length; i < l; i++, length++) {
            const value = values[i];
            if (value === void 0 || value === null) {
              return;
            } else if (typeof value === "object" && childType) {
              assertInstanceType(value, childType, self2, i);
            }
            changeTree.indexedOperation(length, OPERATION.ADD);
            items.push(value);
            tmpItems.push(value);
            if (value[$changes]?.setParent(this, changeTree.root, length)) {
              changeTree.flags |= REATTACHED_CHILD;
            }
          }
          return length;
        }
        /**
         * Removes the last element from an array and returns it.
         */
        pop() {
          const self2 = this[$proxyTarget];
          const tmpItems = self2.tmpItems;
          const deletedIndexes = self2.deletedIndexes;
          let index = -1;
          for (let i = tmpItems.length - 1; i >= 0; i--) {
            if (deletedIndexes[i] !== true) {
              index = i;
              break;
            }
          }
          if (index < 0) {
            return void 0;
          }
          if (self2.$settleReorder(index)) {
            return this.pop();
          }
          const cancel = self2.$isUnsentAdd(index);
          self2[$changes].delete(index);
          if (cancel) {
            self2.$cancelAdd(index);
          } else {
            deletedIndexes[index] = true;
          }
          return self2.items.pop();
        }
        at(index) {
          if (index < 0)
            index += this.length;
          return this.items[index];
        }
        /**
         * items-index → wire (tmpItems) index. Identity while no deletions are
         * staged this tick; otherwise maps to the index-th live (non-deleted)
         * tmpItems slot — the same live-index walk `splice()` uses. Without the
         * translation, index writes recorded after a same-tick `shift()`/`splice()`
         * land on the wrong wire slots.
         */
        $wireIndex(index) {
          const deletedIndexes = this.deletedIndexes;
          if (deletedIndexes.length === 0) {
            return index;
          }
          const tmpItems = this.tmpItems;
          let live = 0;
          for (let i = 0; i < tmpItems.length; i++) {
            if (deletedIndexes[i] !== true) {
              if (live === index) {
                return i;
              }
              live++;
            }
          }
          return tmpItems.length + (index - live);
        }
        /**
         * True when `sort()` can re-state the order as one REPLACE per moved slot
         * on top of this tick's pending ops. A staged delete can't take it: its
         * slot would be re-pointed at whichever element sorted into it. Nor can a
         * Schema child's ADD or DELETE: REPLACE moves an instance without
         * touching its refCount, so a merged slot would ship a known instance as
         * new, or never create the new one.
         */
        $canReorderInPlace() {
          if (this.deletedIndexes.length > 0) {
            return false;
          }
          if (typeof this[$childType] === "string") {
            return true;
          }
          for (const op of this[$changes].collDirty.values()) {
            if ((op & (OPERATION.ADD | OPERATION.DELETE)) !== 0) {
              return false;
            }
          }
          return true;
        }
        /**
         * Schema children only. A pending REPLACE at wire slot `at` is `sort()`
         * moving an instance in, and the slot holds a single op: a delete or
         * write merged into it would name the instance the client holds there,
         * which `sort()` moved elsewhere. Re-state the array first so the op
         * lands on an unsent ADD instead. Never while paused: the re-state would
         * discard the tick's recorded ops without recording anything back.
         *
         * Returns true when it did — wire indexes computed before are stale.
         */
        $settleReorder(at) {
          if (typeof this[$childType] === "string") {
            return false;
          }
          const changeTree = this[$changes];
          if (changeTree.paused || changeTree.operationAt(at) !== OPERATION.REPLACE) {
            return false;
          }
          this.$restate(this.items.slice());
          return true;
        }
        /**
         * Full re-state: CLEAR, then re-ADD `values` in order — for when this
         * tick's ops can't be carried across a reorder. Only ops every SDK
         * decoder already speaks; Schema children's refCounts re-balance through
         * `Root.add`'s refCount-0 restage. `clear()` also drops staged holes
         * (discard → `$onEncodeEnd`).
         */
        $restate(values) {
          const proxy = this[$changes].ref;
          proxy.clear();
          proxy.push(...values);
        }
        /**
         * True when wire slot `at` holds an ADD recorded this tick that no client
         * has seen, so the slot can be erased outright instead of shipping a
         * DELETE for something nobody has. For Schema children that DELETE goes
         * out as DELETE_BY_REFID, which the decoder resolves against every
         * reference to the instance — a phantom one decrements a refCount owned
         * by whichever other collection still holds it. For primitives it goes
         * out positionally, and unless the slot was a tail append the client
         * holds a different element there — `unshift(x); shift()` would delete
         * the client's first element (issue #246).
         *
         * Call BEFORE `ChangeTree.delete()`, which overwrites the ADD. One mask
         * test rules out both hazards (a same-tick full sync made the pending
         * indexes load-bearing; a stream journal owns the positions).
         */
        $isUnsentAdd(at) {
          const changeTree = this[$changes];
          return (changeTree.flags & (PENDING_SHIPPED_BY_FULL_SYNC | IS_STREAM_COLLECTION)) === 0 && !changeTree.paused && changeTree.operationAt(at) === OPERATION.ADD;
        }
        /**
         * Erase a wire slot whose ADD never reached a client. The staged layout
         * closes over it, so no emitter — shared pass, view drain, snapshot or
         * stream — can address it: the add never happened.
         *
         * Caller must have run `changeTree.delete(at)` FIRST: it resolves
         * `$getByIndex(at)` against the still-intact snapshot (splicing first
         * would resolve the next element) and releases the element's refCount.
         */
        $cancelAdd(at, reindex = true) {
          const changeTree = this[$changes];
          const removed = this.tmpItems[at];
          this.tmpItems.splice(at, 1);
          if (this.deletedIndexes.length > 0) {
            this.deletedIndexes.splice(at, 1);
          }
          changeTree.removeAt(at, 1);
          this.replacedItems?.splice(at, 1);
          const removedTree = removed?.[$changes];
          if (removedTree !== void 0 && removedTree.root === void 0) {
            removedTree.removeParent(this);
          }
          if (reindex) {
            this.$reindexChildren(at);
          }
        }
        /**
         * Remember the element the client holds at wire slot `at` before its
         * `tmpItems` entry is overwritten (see `replacedItems`). First write wins:
         * after one replacement `tmpItems` no longer holds the client's element.
         * Call only for a slot the client holds — not one with an unsent ADD.
         */
        $stashReplaced(at) {
          if (typeof this[$childType] === "string") {
            return;
          }
          const changeTree = this[$changes];
          if (changeTree.paused || changeTree.isFullStateOnly) {
            return;
          }
          const replaced = this.replacedItems ?? (this.replacedItems = []);
          if (replaced[at] === void 0) {
            replaced[at] = this.tmpItems[at];
          }
        }
        /**
         * Open wire slots at `at` for `values` — the inverse of `$cancelAdd`.
         * Records their ADDs, attaches them, and keeps every per-slot structure
         * aligned. `parent` is the Proxy: the array's public identity.
         */
        $insertSlots(parent, at, values) {
          const changeTree = this[$changes];
          const count = values.length;
          changeTree.insertAt(at, count);
          for (let i = 0; i < count; i++) {
            if (values[i]?.[$changes]?.setParent(parent, changeTree.root, at + i)) {
              changeTree.flags |= REATTACHED_CHILD;
            }
          }
          if (at === 0) {
            this.tmpItems.unshift(...values);
          } else {
            this.tmpItems.splice(at, 0, ...values);
          }
          if (this.deletedIndexes.length > 0) {
            this.deletedIndexes.splice(at, 0, ...new Array(count).fill(false));
          }
          this.replacedItems?.splice(at, 0, ...new Array(count));
          this.$reindexChildren(at + count);
        }
        /**
         * Re-point children at their wire slot. `ChangeTree._parentIndex` caches
         * the slot a child holds in `tmpItems`, and StateView addresses per-view
         * ADD/DELETE with it — so a reorder that leaves it behind aims those ops
         * at whichever element inherited the slot (issue #231).
         *
         * The filter check is a correctness boundary, not a tunable: StateView is
         * the only reader and reaches the index only through a filtered array
         * (`addParentOf` bails on `hasFilteredFields`, `remove` on the child's
         * `isFiltered`). Everything else stops at the flag read instead of walking
         * its children every tick.
         *
         * Callers name the lowest slot that moved as `from`. Compaction cannot, so
         * it hands over the pre-compaction layout as `staged` and the unchanged
         * prefix is skipped instead. Either way tail churn walks nothing.
         */
        $reindexChildren(from, staged) {
          if (!this[$changes].hasFilteredFields) {
            return;
          }
          if (typeof this[$childType] === "string") {
            return;
          }
          const tmpItems = this.tmpItems;
          const length = tmpItems.length;
          if (staged !== void 0) {
            while (from < length && tmpItems[from] === staged[from]) {
              from++;
            }
          }
          for (let i = from; i < length; i++) {
            tmpItems[i]?.[$changes]?.setParentIndex(this, i);
          }
        }
        // encoding only. Returns the wire index the change was recorded at
        // (undefined when nothing was recorded).
        $changeAt(index, value) {
          if (value === void 0 || value === null) {
            console.error("ArraySchema items cannot be null nor undefined; Use `splice(index, 1)` instead.");
            return void 0;
          }
          if (this.items[index] === value) {
            return void 0;
          }
          const wireIndex = this.$wireIndex(index);
          if (this.$settleReorder(wireIndex)) {
            return this.$changeAt(index, value);
          }
          const changeTree = this[$changes];
          const replacing = this.items[index] !== void 0;
          let operation = OPERATION.ADD;
          if (replacing && typeof value !== "object") {
            operation = OPERATION.REPLACE;
          } else if (replacing && changeTree.operationAt(wireIndex) !== OPERATION.ADD) {
            this.$stashReplaced(wireIndex);
            operation = OPERATION.DELETE_AND_ADD;
          }
          changeTree.change(wireIndex, operation);
          if (value[$changes]?.setParent(this, changeTree.root, wireIndex)) {
            changeTree.flags |= REATTACHED_CHILD;
          }
          return wireIndex;
        }
        // decoding only
        $setAt(index, value, operation) {
          if (operation === OPERATION.ADD && this.items[index] !== void 0) {
            this.items.splice(index, 0, value);
          } else if (operation === OPERATION.DELETE_AND_MOVE) {
            this.items.splice(index, 1);
            this.items[index] = value;
          } else {
            if (index > this.items.length) {
              this._needsCompaction = true;
            }
            this.items[index] = value;
          }
        }
        clear() {
          const self2 = this[$proxyTarget];
          if (self2.items.length === 0) {
            return;
          }
          const changeTree = self2[$changes];
          changeTree.forEachChild((childChangeTree, _) => {
            changeTree.root?.remove(childChangeTree);
            childChangeTree.removeParent(self2);
          });
          changeTree.flags &= ~REATTACHED_CHILD;
          changeTree.discard();
          changeTree.operation(OPERATION.CLEAR);
          self2.items.length = 0;
          self2.tmpItems.length = 0;
          self2.replacedItems = void 0;
        }
        /**
         * Pool reset: empty this array and recycle its ChangeTree WITHOUT recording
         * any wire op (the parent field's ADD/DELETE owns the wire). Recurses into
         * ref-type children. Called by Schema.reset when a pooled entity has an
         * array field. The instance must already be detached from the encoder.
         */
        [$reset]() {
          const self2 = this[$proxyTarget] ?? this;
          const changeTree = self2[$changes];
          if (changeTree.isStreamCollection) {
            throw new Error(`@colyseus/schema: cannot reset a streamed ArraySchema (pooling not supported).`);
          }
          const items = self2.items;
          for (let i = 0; i < items.length; i++)
            items[i]?.[$reset]?.();
          self2.items.length = 0;
          self2.tmpItems.length = 0;
          self2.deletedIndexes.length = 0;
          self2.replacedItems = void 0;
          changeTree.recycle();
          self2[$refId] = void 0;
        }
        /**
         * Combines two or more arrays.
         * @param items Additional items to add to the end of array1.
         */
        // @ts-ignore
        concat(...items) {
          return new _ArraySchema(...this.items.concat(...items));
        }
        /**
         * Adds all the elements of an array separated by the specified separator string.
         * @param separator A string used to separate one element of an array from the next in the resulting String. If omitted, the array elements are separated with a comma.
         */
        join(separator) {
          return this.items.join(separator);
        }
        /**
         * Reverses the elements in an Array.
         */
        // @ts-ignore
        reverse() {
          const self2 = this[$proxyTarget];
          const changeTree = self2[$changes];
          if (changeTree.paused) {
            self2.items.reverse();
            return this;
          }
          if (changeTree.has() || self2.deletedIndexes.length > 0) {
            self2.$restate(self2.items.slice().reverse());
            return this;
          }
          changeTree.operation(OPERATION.REVERSE);
          self2.items.reverse();
          self2.tmpItems.reverse();
          self2.$reindexChildren(0);
          return this;
        }
        /**
         * Removes the first element from an array and returns it.
         */
        shift() {
          const self2 = this[$proxyTarget];
          const items = self2.items;
          if (items.length === 0) {
            return void 0;
          }
          const changeTree = self2[$changes];
          const deletedIndexes = self2.deletedIndexes;
          let index = 0;
          while (deletedIndexes[index] === true) {
            index++;
          }
          if (self2.$settleReorder(index)) {
            return this.shift();
          }
          const cancel = self2.$isUnsentAdd(index);
          changeTree.delete(index, OPERATION.DELETE);
          if (cancel) {
            self2.$cancelAdd(index);
          } else {
            deletedIndexes[index] = true;
          }
          return items.shift();
        }
        /**
         * Returns a section of an array.
         * @param start The beginning of the specified portion of the array.
         * @param end The end of the specified portion of the array. This is exclusive of the element at the index 'end'.
         */
        slice(start, end) {
          const sliced = new _ArraySchema();
          sliced.push(...this.items.slice(start, end));
          return sliced;
        }
        /**
         * Sorts an array.
         * @param compareFn Function used to determine the order of the elements. It is expected to return
         * a negative value if first argument is less than second argument, zero if they're equal and a positive
         * value otherwise. If omitted, the elements are sorted in ascending, ASCII character order.
         * ```ts
         * [11,2,22,1].sort((a, b) => a - b)
         * ```
         */
        sort(compareFn = DEFAULT_SORT) {
          const self2 = this[$proxyTarget];
          const items = self2.items;
          const changeTree = self2[$changes];
          if (changeTree.paused) {
            items.sort(compareFn);
            return this;
          }
          if (!self2.$canReorderInPlace()) {
            self2.$restate(items.slice().sort(compareFn));
            return this;
          }
          const tmpItems = self2.tmpItems;
          const everySlot = typeof self2[$childType] === "string" && changeTree.has();
          items.sort(compareFn);
          let firstMoved = -1;
          for (let i = 0, l = items.length; i < l; i++) {
            const moved = tmpItems[i] !== items[i];
            if (!moved && !everySlot) {
              continue;
            }
            if (moved && firstMoved < 0) {
              firstMoved = i;
            }
            changeTree.change(i, OPERATION.REPLACE);
            tmpItems[i] = items[i];
          }
          if (firstMoved >= 0) {
            self2.$reindexChildren(firstMoved);
          }
          return this;
        }
        /**
         * Removes elements from an array and, if necessary, inserts new elements in their place, returning the deleted elements.
         * @param start The zero-based location in the array from which to start removing elements.
         * @param deleteCount The number of elements to remove.
         * @param insertItems Elements to insert into the array in place of the deleted elements.
         */
        splice(start, deleteCount, ...insertItems) {
          const self2 = this[$proxyTarget];
          const changeTree = self2[$changes];
          const items = self2.items;
          const tmpItems = self2.tmpItems;
          const deletedIndexes = self2.deletedIndexes;
          const itemsLength = items.length;
          const tmpItemsLength = tmpItems.length;
          const insertCount = insertItems.length;
          const relativeStart = Math.trunc(start) || 0;
          start = relativeStart < 0 ? Math.max(itemsLength + relativeStart, 0) : Math.min(relativeStart, itemsLength);
          deleteCount = arguments.length === 1 ? itemsLength - start : Math.min(Math.max(Math.trunc(deleteCount) || 0, 0), itemsLength - start);
          const indexes = [];
          for (let i = 0; i < tmpItemsLength; i++) {
            if (deletedIndexes[i] !== true) {
              indexes.push(i);
            }
          }
          let unsent;
          const deleteEnd = start + deleteCount;
          for (let i = start; i < deleteEnd; i++) {
            if (self2.$settleReorder(indexes[i])) {
              return this.splice(start, deleteCount, ...insertItems);
            }
          }
          for (let i = start; i < deleteEnd; i++) {
            const index = indexes[i];
            const isUnsent = self2.$isUnsentAdd(index);
            changeTree.delete(index, OPERATION.DELETE);
            if (isUnsent) {
              (unsent ?? (unsent = [])).push(index);
            } else {
              deletedIndexes[index] = true;
            }
          }
          if (insertCount > 0) {
            const base = indexes[start] ?? tmpItemsLength;
            const reuse = Math.min(insertCount, deleteCount);
            for (let i = 0; i < reuse; i++) {
              const addIndex = base + i;
              const u = unsent !== void 0 ? unsent.indexOf(addIndex) : -1;
              if (u !== -1) {
                unsent.splice(u, 1);
              }
              let op = OPERATION.ADD;
              if (deletedIndexes[addIndex]) {
                self2.$stashReplaced(addIndex);
                op = OPERATION.DELETE_AND_ADD;
              }
              changeTree.indexedOperation(addIndex, op);
              tmpItems[addIndex] = insertItems[i];
              deletedIndexes[addIndex] = false;
              if (insertItems[i][$changes]?.setParent(this, changeTree.root, addIndex)) {
                changeTree.flags |= REATTACHED_CHILD;
              }
            }
            if (insertCount > reuse) {
              self2.$insertSlots(this, base + reuse, insertItems.slice(reuse));
            }
          }
          if (unsent !== void 0 && unsent.length > 0) {
            for (let i = unsent.length - 1; i >= 0; i--) {
              self2.$cancelAdd(unsent[i], false);
            }
            self2.$reindexChildren(unsent[0]);
          }
          changeTree.root?.enqueueChangeTree(changeTree);
          return items.splice(start, deleteCount, ...insertItems);
        }
        /**
         * Inserts new elements at the start of an array.
         * @param items  Elements to insert at the start of the Array.
         */
        unshift(...items) {
          const self2 = this[$proxyTarget];
          self2.$insertSlots(this, self2.$wireIndex(0), items);
          return self2.items.unshift(...items);
        }
        /**
         * Returns the index of the first occurrence of a value in an array.
         * @param searchElement The value to locate in the array.
         * @param fromIndex The array index at which to begin the search. If fromIndex is omitted, the search starts at index 0.
         */
        indexOf(searchElement, fromIndex) {
          return this.items.indexOf(searchElement, fromIndex);
        }
        /**
         * Returns the index of the last occurrence of a specified value in an array.
         * @param searchElement The value to locate in the array.
         * @param fromIndex The array index at which to begin the search. If fromIndex is omitted, the search starts at the last index in the array.
         */
        lastIndexOf(searchElement, fromIndex = this.length - 1) {
          return this.items.lastIndexOf(searchElement, fromIndex);
        }
        every(callbackfn, thisArg) {
          return this.items.every(callbackfn, thisArg);
        }
        /**
         * Determines whether the specified callback function returns true for any element of an array.
         * @param callbackfn A function that accepts up to three arguments. The some method calls
         * the callbackfn function for each element in the array until the callbackfn returns a value
         * which is coercible to the Boolean value true, or until the end of the array.
         * @param thisArg An object to which the this keyword can refer in the callbackfn function.
         * If thisArg is omitted, undefined is used as the this value.
         */
        some(callbackfn, thisArg) {
          return this.items.some(callbackfn, thisArg);
        }
        /**
         * Performs the specified action for each element in an array.
         * @param callbackfn  A function that accepts up to three arguments. forEach calls the callbackfn function one time for each element in the array.
         * @param thisArg  An object to which the this keyword can refer in the callbackfn function. If thisArg is omitted, undefined is used as the this value.
         */
        forEach(callbackfn, thisArg) {
          return this.items.forEach(callbackfn, thisArg);
        }
        /**
         * Calls a defined callback function on each element of an array, and returns an array that contains the results.
         * @param callbackfn A function that accepts up to three arguments. The map method calls the callbackfn function one time for each element in the array.
         * @param thisArg An object to which the this keyword can refer in the callbackfn function. If thisArg is omitted, undefined is used as the this value.
         */
        map(callbackfn, thisArg) {
          return this.items.map(callbackfn, thisArg);
        }
        filter(callbackfn, thisArg) {
          return this.items.filter(callbackfn, thisArg);
        }
        /**
         * Calls the specified callback function for all the elements in an array. The return value of the callback function is the accumulated result, and is provided as an argument in the next call to the callback function.
         * @param callbackfn A function that accepts up to four arguments. The reduce method calls the callbackfn function one time for each element in the array.
         * @param initialValue If initialValue is specified, it is used as the initial value to start the accumulation. The first call to the callbackfn function provides this value as an argument instead of an array value.
         */
        reduce(callbackfn, initialValue) {
          return this.items.reduce.apply(this.items, arguments);
        }
        /**
         * Calls the specified callback function for all the elements in an array, in descending order. The return value of the callback function is the accumulated result, and is provided as an argument in the next call to the callback function.
         * @param callbackfn A function that accepts up to four arguments. The reduceRight method calls the callbackfn function one time for each element in the array.
         * @param initialValue If initialValue is specified, it is used as the initial value to start the accumulation. The first call to the callbackfn function provides this value as an argument instead of an array value.
         */
        reduceRight(callbackfn, initialValue) {
          return this.items.reduceRight.apply(this.items, arguments);
        }
        /**
         * Returns the value of the first element in the array where predicate is true, and undefined
         * otherwise.
         * @param predicate find calls predicate once for each element of the array, in ascending
         * order, until it finds one where predicate returns true. If such an element is found, find
         * immediately returns that element value. Otherwise, find returns undefined.
         * @param thisArg If provided, it will be used as the this value for each invocation of
         * predicate. If it is not provided, undefined is used instead.
         */
        find(predicate, thisArg) {
          return this.items.find(predicate, thisArg);
        }
        /**
         * Returns the index of the first element in the array where predicate is true, and -1
         * otherwise.
         * @param predicate find calls predicate once for each element of the array, in ascending
         * order, until it finds one where predicate returns true. If such an element is found,
         * findIndex immediately returns that element index. Otherwise, findIndex returns -1.
         * @param thisArg If provided, it will be used as the this value for each invocation of
         * predicate. If it is not provided, undefined is used instead.
         */
        findIndex(predicate, thisArg) {
          return this.items.findIndex(predicate, thisArg);
        }
        /**
         * Returns the this object after filling the section identified by start and end with value
         * @param value value to fill array section with
         * @param start index to start filling the array at. If start is negative, it is treated as
         * length+start where length is the length of the array.
         * @param end index to stop filling the array at. If end is negative, it is treated as
         * length+end.
         */
        fill(value, start, end) {
          throw new Error("ArraySchema#fill() not implemented");
        }
        /**
         * Returns the this object after copying a section of the array identified by start and end
         * to the same array starting at position target
         * @param target If target is negative, it is treated as length+target where length is the
         * length of the array.
         * @param start If start is negative, it is treated as length+start. If end is negative, it
         * is treated as length+end.
         * @param end If not specified, length of the this object is used as its default value.
         */
        copyWithin(target2, start, end) {
          throw new Error("ArraySchema#copyWithin() not implemented");
        }
        /**
         * Returns a string representation of an array.
         */
        toString() {
          return this.items.toString();
        }
        /**
         * Returns a string representation of an array. The elements are converted to string using their toLocalString methods.
         */
        toLocaleString() {
          return this.items.toLocaleString();
        }
        /** Iterator */
        [Symbol.iterator]() {
          return this.items[Symbol.iterator]();
        }
        static get [Symbol.species]() {
          return _ArraySchema;
        }
        /**
         * Returns an iterable of key, value pairs for every entry in the array
         */
        entries() {
          return this.items.entries();
        }
        /**
         * Returns an iterable of keys in the array
         */
        keys() {
          return this.items.keys();
        }
        /**
         * Returns an iterable of values in the array
         */
        values() {
          return this.items.values();
        }
        /**
         * Determines whether an array includes a certain element, returning true or false as appropriate.
         * @param searchElement The element to search for.
         * @param fromIndex The position in this array at which to begin searching for searchElement.
         */
        includes(searchElement, fromIndex) {
          return this.items.includes(searchElement, fromIndex);
        }
        //
        // ES2022
        //
        /**
         * Calls a defined callback function on each element of an array. Then, flattens the result into
         * a new array.
         * This is identical to a map followed by flat with depth 1.
         *
         * @param callback A function that accepts up to three arguments. The flatMap method calls the
         * callback function one time for each element in the array.
         * @param thisArg An object to which the this keyword can refer in the callback function. If
         * thisArg is omitted, undefined is used as the this value.
         */
        // @ts-ignore
        flatMap(callback, thisArg) {
          throw new Error("ArraySchema#flatMap() is not supported.");
        }
        /**
         * Returns a new array with all sub-array elements concatenated into it recursively up to the
         * specified depth.
         *
         * @param depth The maximum recursion depth
         */
        // @ts-ignore
        flat(depth) {
          throw new Error("ArraySchema#flat() is not supported.");
        }
        findLast() {
          return this.items.findLast.apply(this.items, arguments);
        }
        findLastIndex(...args) {
          return this.items.findLastIndex.apply(this.items, arguments);
        }
        //
        // ES2023
        //
        with(index, value) {
          const copy = this.items.slice();
          if (index < 0)
            index += this.length;
          copy[index] = value;
          return new _ArraySchema(...copy);
        }
        toReversed() {
          return this.items.slice().reverse();
        }
        toSorted(compareFn) {
          return this.items.slice().sort(compareFn);
        }
        // @ts-ignore
        toSpliced(start, deleteCount, ...items) {
          const copy = this.items.slice();
          copy.splice.apply(copy, arguments);
          return copy;
        }
        shuffle() {
          return this.move((_) => {
            let currentIndex = this.items.length;
            while (currentIndex != 0) {
              let randomIndex = Math.floor(Math.random() * currentIndex);
              currentIndex--;
              [this[currentIndex], this[randomIndex]] = [this[randomIndex], this[currentIndex]];
            }
          });
        }
        /**
         * Allows to move items around in the array.
         *
         * Example:
         *     state.cards.move((cards) => {
         *         [cards[4], cards[3]] = [cards[3], cards[4]];
         *         [cards[3], cards[2]] = [cards[2], cards[3]];
         *         [cards[2], cards[0]] = [cards[0], cards[2]];
         *         [cards[1], cards[1]] = [cards[1], cards[1]];
         *         [cards[0], cards[0]] = [cards[0], cards[0]];
         *     })
         *
         * @param cb
         * @returns
         */
        move(cb) {
          this.isMovingItems = true;
          cb(this);
          this.isMovingItems = false;
          return this;
        }
        /**
         * Encoder-only. Reads the staged-snapshot (`tmpItems`) so the encoder can
         * resolve a wire-index even after the user has mutated `items` mid-tick.
         * The decoder reads `items[index]` directly — see `decodeArray` and
         * `$deleteByIndex` below.
         */
        [(_a = Symbol.unscopables, $getByIndex)](index, isEncodeAll = false) {
          const self2 = this[$proxyTarget] ?? this;
          return isEncodeAll ? self2.items[index] : self2.deletedIndexes[index] ? self2.items[index] : self2.tmpItems[index] || self2.items[index];
        }
        [$deleteByIndex](index) {
          const self2 = this[$proxyTarget] ?? this;
          self2.items[index] = void 0;
          self2._needsCompaction = true;
        }
        [$onEncodeEnd]() {
          const staged = this.tmpItems;
          this.tmpItems = this.items.slice();
          this.replacedItems = void 0;
          if (this.deletedIndexes.length > 0) {
            this.$reindexChildren(0, staged);
            this.deletedIndexes.length = 0;
          }
        }
        [$onDecodeEnd]() {
          const self2 = this[$proxyTarget] ?? this;
          if (self2._needsCompaction) {
            self2._needsCompaction = false;
            self2.items = self2.items.filter((item) => item !== void 0);
          }
        }
        [$resyncPrune](visited, prune, keep) {
          const self2 = this[$proxyTarget] ?? this;
          const items = self2.items;
          let removed = false;
          for (let i = 0; i < items.length; i++) {
            const value = items[i];
            if (visited.has(i)) {
              keep(value);
              continue;
            }
            removed = true;
            prune(value, i);
            self2[$deleteByIndex](i);
          }
          if (removed) {
            self2[$onDecodeEnd]();
          }
        }
        toArray() {
          return this.items.slice(0);
        }
        toJSON() {
          return this.toArray().map((value) => {
            return typeof value["toJSON"] === "function" ? value["toJSON"]() : value;
          });
        }
        //
        // Decoding utilities
        //
        clone(isDecoding) {
          let cloned;
          if (isDecoding) {
            cloned = new _ArraySchema();
            cloned.push(...this.items);
          } else {
            cloned = new _ArraySchema(...this.map((item) => item[$changes] ? item.clone() : item));
          }
          return cloned;
        }
      };
      __publicField(_ArraySchema, _c, encodeArray);
      __publicField(_ArraySchema, _b, decodeArray);
      /** Integer tag read by `decodeKeyValueOperation` — see `CollectionKind`. */
      __publicField(_ArraySchema, "COLLECTION_KIND", CollectionKind.Array);
      ArraySchema = _ArraySchema;
      registerType("array", { constructor: ArraySchema });
      MapJournal = class {
        constructor() {
          /** index → key (was MapSchema.$indexes). Used by encoder and decoder. */
          __publicField(this, "keyByIndex", /* @__PURE__ */ new Map());
          /**
           * key → index (was MapSchema._collectionIndexes — forward direction).
           * Server-only. Plain object so MapSchema can expose it via a getter
           * for backwards-compatible `_collectionIndexes?.[key]` access from
           * ChangeTree.forEachChild and similar polymorphic call sites. Null
           * prototype, so keys like `"constructor"` or `"__proto__"` never resolve
           * to an inherited `Object.prototype` member.
           */
          __publicField(this, "indexByKey", /* @__PURE__ */ Object.create(null));
          /** Monotonic counter for assigning new indexes. Server-only. */
          __publicField(this, "nextIndex", 0);
          /**
           * Snapshot of values at the moment they were deleted. Lazy — only
           * allocated on first delete, since most maps are pure-grow and never
           * touch this. Used by `MapSchema[$filter]` to check view visibility
           * of a value that's already been removed from `$items` but whose
           * DELETE op is still in the encode queue.
           */
          __publicField(this, "snapshots");
        }
        // ──────────────────────────────────────────────────────────────────
        // Server-side: recording mutations
        // ──────────────────────────────────────────────────────────────────
        /** Get the index assigned to a key, or undefined if never assigned. */
        indexOf(key) {
          const idx = this.indexByKey[key];
          return idx === void 0 ? void 0 : idx;
        }
        /** Assign and return a new wire index for an unseen key. */
        assign(key) {
          const index = this.nextIndex++;
          this.indexByKey[key] = index;
          this.keyByIndex.set(index, key);
          return index;
        }
        /** Stash a value at the moment it's deleted (for filter visibility checks). */
        snapshot(index, value) {
          (this.snapshots ?? (this.snapshots = /* @__PURE__ */ new Map())).set(index, value);
        }
        /** Discard a snapshot — called when a deleted slot is being re-set. */
        forgetSnapshot(index) {
          this.snapshots?.delete(index);
        }
        /** Look up a snapshot. Returns undefined if no DELETE is pending for this index. */
        snapshotAt(index) {
          return this.snapshots?.get(index);
        }
        // ──────────────────────────────────────────────────────────────────
        // Client-side (decoder): index↔key sync from the wire
        // ──────────────────────────────────────────────────────────────────
        /** Decoder calls this when it sees an ADD/DELETE_AND_ADD on the wire. */
        setIndex(index, key) {
          this.keyByIndex.set(index, key);
          this.indexByKey[key] = index;
        }
        // ──────────────────────────────────────────────────────────────────
        // Lookups (both sides)
        // ──────────────────────────────────────────────────────────────────
        /** Reverse lookup: wire index → key. */
        keyOf(index) {
          return this.keyByIndex.get(index);
        }
        // ──────────────────────────────────────────────────────────────────
        // Lifecycle
        // ──────────────────────────────────────────────────────────────────
        /**
         * Called from MapSchema's $onEncodeEnd hook.
         * Cleans up index/key mappings for entries that were deleted in this tick.
         */
        cleanupAfterEncode() {
          if (this.snapshots === void 0)
            return;
          for (const [index] of this.snapshots) {
            const key = this.keyByIndex.get(index);
            if (key !== void 0) {
              delete this.indexByKey[key];
              this.keyByIndex.delete(index);
            }
          }
          this.snapshots.clear();
        }
        /** Reset everything (called on .clear()). */
        reset() {
          this.indexByKey = /* @__PURE__ */ Object.create(null);
          this.keyByIndex.clear();
          this.snapshots?.clear();
          this.nextIndex = 0;
        }
      };
      _MapSchema = class _MapSchema {
        constructor(initialValues) {
          __publicField(this, _e2);
          __publicField(this, _d2);
          __publicField(this, "childType");
          __publicField(this, _c2);
          __publicField(this, "$items", /* @__PURE__ */ new Map());
          /**
           * Wire-protocol identity + change-tracking metadata for this map.
           *
           * Owns: index↔key mapping, monotonic index counter, snapshots of removed
           * values for filter visibility checks. Replaces what used to live as three
           * separate fields on this class ($indexes, _collectionIndexes, deletedItems).
           */
          __publicField(this, "journal", new MapJournal());
          /**
           * Streamable state — lazily allocated by `inheritedFlags` (or the
           * `maxPerTick` setter) when streaming actually activates. `undefined`
           * on every non-streaming MapSchema so the common case pays zero
           * Map/Set allocation. Single slot → hidden-class shape stays stable
           * across streaming and non-streaming instances.
           */
          __publicField(this, "_stream");
          Object.defineProperty(this, $changes, {
            value: new ChangeTree(this),
            enumerable: false,
            writable: true
          });
          this[$childType] = void 0;
          if (initialValues) {
            if (initialValues instanceof Map || initialValues instanceof _MapSchema) {
              initialValues.forEach((v, k) => this.set(k, v));
            } else {
              for (const k in initialValues) {
                this.set(k, initialValues[k]);
              }
            }
          }
        }
        /** Max ADD ops emitted per tick per view. Ignored outside streaming mode. */
        get maxPerTick() {
          return this._stream?.maxPerTick ?? 32;
        }
        set maxPerTick(n) {
          (this._stream ?? (this._stream = createStreamableState())).maxPerTick = n;
        }
        /**
         * Per-view priority callback for `.stream()` maps. Initialized from the
         * schema declaration (`t.map(X).stream().priority(fn)` or `@type({ map,
         * priority })`); assigning here overrides for this instance. Only fires
         * during `encodeView` — broadcast mode drains FIFO.
         */
        get priority() {
          return this._stream?.priority;
        }
        set priority(fn) {
          (this._stream ?? (this._stream = createStreamableState())).priority = fn;
        }
        /** Backwards-compat alias for `journal.keyByIndex`. */
        get $indexes() {
          return this.journal.keyByIndex;
        }
        /**
         * Backwards-compat alias for `journal.indexByKey`. Plain object so
         * polymorphic call sites like `ref._collectionIndexes?.[key]` keep working.
         */
        get _collectionIndexes() {
          return this.journal.indexByKey;
        }
        /**
         * Determine if a property must be filtered.
         * - If returns false, the property is NOT going to be encoded.
         * - If returns true, the property is going to be encoded.
         *
         * Encoding with "filters" happens in two steps:
         * - First, the encoder iterates over all "not owned" properties and encodes them.
         * - Then, the encoder iterates over all "owned" properties per instance and encodes them.
         */
        static [(_e2 = $changes, _d2 = $refId, _c2 = $childType, _b2 = $encoder, _a2 = $decoder, $filter)](ref, index, view2) {
          if (!view2 || typeof ref[$childType] === "string")
            return true;
          const value = ref[$getByIndex](index) ?? ref.journal.snapshotAt(index);
          return view2.isChangeTreeVisible(value[$changes]);
        }
        static is(type2) {
          return type2["map"] !== void 0;
        }
        /**
         * Decoder-side factory. Skips the tracking `ChangeTree` allocation;
         * `Object.create` also bypasses the class-field initializers, so we
         * replicate the minimum slot init here. Must stay in sync with the
         * class-field declarations above and with the constructor body.
         */
        static initializeForDecoder() {
          const self2 = Object.create(_MapSchema.prototype);
          self2.$items = /* @__PURE__ */ new Map();
          self2.journal = new MapJournal();
          self2[$childType] = void 0;
          installUntrackedChangeTree(self2);
          return self2;
        }
        /** Iterator */
        [Symbol.iterator]() {
          return this.$items[Symbol.iterator]();
        }
        get [Symbol.toStringTag]() {
          return this.$items[Symbol.toStringTag];
        }
        static get [Symbol.species]() {
          return _MapSchema;
        }
        set(key, value) {
          if (value === void 0 || value === null) {
            throw new Error(`MapSchema#set('${key}', ${value}): trying to set ${value} value on '${key}'.`);
          } else if (typeof value === "object" && this[$childType]) {
            assertInstanceType(value, this[$childType], this, key);
          }
          key = key.toString();
          const changeTree = this[$changes];
          const isRef = value[$changes] !== void 0;
          const journal = this.journal;
          let index = journal.indexOf(key);
          let operation;
          if (index !== void 0) {
            operation = OPERATION.REPLACE;
            const previousValue = this.$items.get(key);
            if (previousValue === value) {
              return;
            } else if (isRef) {
              operation = OPERATION.DELETE_AND_ADD;
              if (previousValue !== void 0) {
                previousValue[$changes].root?.remove(previousValue[$changes]);
              }
            }
            if (journal.snapshotAt(index) !== void 0) {
              journal.forgetSnapshot(index);
            }
          } else {
            index = journal.assign(key);
            operation = OPERATION.ADD;
          }
          this.$items.set(key, value);
          if (operation === OPERATION.ADD && changeTree.isStreamCollection) {
            if (changeTree.root !== void 0) {
              streamRouteAdd(this, changeTree.root, index);
            }
          } else {
            changeTree.change(index, operation);
          }
          if (isRef) {
            value[$changes].setParent(this, changeTree.root, index);
          }
          return this;
        }
        get(key) {
          return this.$items.get(key);
        }
        /**
         * Returns the value for `key` if present. Otherwise inserts `defaultValue`
         * (tracked as an ADD change, like `set()`) and returns it.
         *
         * Mirrors `Map.prototype.getOrInsert` (TC39 "upsert" proposal, typed in
         * TypeScript 6's standard library).
         */
        getOrInsert(key, defaultValue) {
          if (this.$items.has(key)) {
            return this.$items.get(key);
          }
          this.set(key, defaultValue);
          return defaultValue;
        }
        /**
         * Returns the value for `key` if present. Otherwise computes a value via
         * `callbackfn(key)`, inserts it (tracked as an ADD change, like `set()`)
         * and returns it. The callback is only invoked when the key is missing.
         *
         * Mirrors `Map.prototype.getOrInsertComputed` (TC39 "upsert" proposal,
         * typed in TypeScript 6's standard library).
         */
        getOrInsertComputed(key, callbackfn) {
          if (this.$items.has(key)) {
            return this.$items.get(key);
          }
          const value = callbackfn(key);
          this.set(key, value);
          return value;
        }
        delete(key) {
          if (!this.$items.has(key)) {
            return false;
          }
          const index = this.journal.indexOf(key);
          const previousValue = this.$items.get(key);
          const changeTree = this[$changes];
          if (changeTree.isStreamCollection) {
            const root = changeTree.root;
            let neverSent = false;
            if (root !== void 0) {
              neverSent = streamRouteRemove(this, root, this[$refId], index);
            }
            if (previousValue?.[$changes] !== void 0) {
              root?.remove(previousValue[$changes]);
            }
            this.$items.delete(key);
            if (!neverSent)
              this.journal.snapshot(index, previousValue);
            return true;
          }
          this.journal.snapshot(index, previousValue);
          changeTree.delete(index);
          return this.$items.delete(key);
        }
        clear() {
          const changeTree = this[$changes];
          changeTree.discard();
          changeTree.forEachChild((childChangeTree, _) => {
            changeTree.root?.remove(childChangeTree);
          });
          this.journal.reset();
          this.$items.clear();
          changeTree.operation(OPERATION.CLEAR);
        }
        /**
         * Pool reset: empty this map and recycle its ChangeTree WITHOUT recording
         * any wire op (the parent field's ADD/DELETE owns the wire). Recurses into
         * ref-type children. Called by Schema.reset when a pooled entity has a
         * map field. The instance must already be detached from the encoder.
         */
        [$reset]() {
          const changeTree = this[$changes];
          if (changeTree.isStreamCollection) {
            throw new Error(`@colyseus/schema: cannot reset a streamed MapSchema (pooling not supported).`);
          }
          this.$items.forEach((value) => value?.[$reset]?.());
          this.$items.clear();
          this.journal.reset();
          changeTree.recycle();
          this[$refId] = void 0;
        }
        has(key) {
          return this.$items.has(key);
        }
        forEach(callbackfn) {
          this.$items.forEach(callbackfn);
        }
        entries() {
          return this.$items.entries();
        }
        keys() {
          return this.$items.keys();
        }
        values() {
          return this.$items.values();
        }
        get size() {
          return this.$items.size;
        }
        // ────── Change tracking control (same API as Schema) ──────
        pauseTracking() {
          this[$changes].pause();
        }
        resumeTracking() {
          this[$changes].resume();
        }
        untracked(fn) {
          return this[$changes].untracked(fn);
        }
        get isTrackingPaused() {
          return this[$changes].paused;
        }
        setIndex(index, key) {
          this.journal.setIndex(index, key);
        }
        getIndex(index) {
          return this.journal.keyOf(index);
        }
        [$getByIndex](index) {
          const key = this.journal.keyOf(index);
          return key !== void 0 ? this.$items.get(key) : void 0;
        }
        [$deleteByIndex](index) {
          const key = this.journal.keyOf(index);
          if (key !== void 0) {
            this.$items.delete(key);
            this.journal.keyByIndex.delete(index);
          }
        }
        [$resyncPrune](visited, prune, keep) {
          let deletedKeys = null;
          this.$items.forEach((value, key) => {
            if (visited.has(key)) {
              keep(value);
              return;
            }
            (deletedKeys ?? (deletedKeys = /* @__PURE__ */ new Set())).add(key);
            prune(value, key);
          });
          if (deletedKeys !== null) {
            deletedKeys.forEach((key) => {
              this.$items.delete(key);
              delete this.journal.indexByKey[key];
            });
            const staleIndexes = [];
            this.journal.keyByIndex.forEach((key, index) => {
              if (deletedKeys.has(key)) {
                staleIndexes.push(index);
              }
            });
            for (let i = 0; i < staleIndexes.length; i++) {
              this.journal.keyByIndex.delete(staleIndexes[i]);
            }
          }
        }
        [$onEncodeEnd]() {
          this.journal.cleanupAfterEncode();
        }
        // ─── Streamable interface (Encoder priority / broadcast pass) ──────
        _dropView(viewId) {
          streamDropView(this, viewId);
        }
        _unregister() {
        }
        toJSON() {
          const map = Object.fromEntries(Array.from(this, ([key, value]) => [
            key,
            typeof value["toJSON"] === "function" ? value["toJSON"]() : value
          ]));
          return map;
        }
        //
        // Decoding utilities
        //
        // @ts-ignore
        clone(isDecoding) {
          let cloned;
          if (isDecoding) {
            cloned = Object.assign(new _MapSchema(), this);
          } else {
            cloned = new _MapSchema();
            this.forEach((value, key) => {
              if (value[$changes]) {
                cloned.set(key, value["clone"]());
              } else {
                cloned.set(key, value);
              }
            });
          }
          return cloned;
        }
      };
      __publicField(_MapSchema, _b2, encodeMapEntry);
      __publicField(_MapSchema, _a2, decodeKeyValueOperation);
      /** Integer tag read by `decodeKeyValueOperation` — see `CollectionKind`. */
      __publicField(_MapSchema, "COLLECTION_KIND", CollectionKind.Map);
      MapSchema = _MapSchema;
      registerType("map", { constructor: MapSchema });
      _CollectionSchema = class _CollectionSchema {
        constructor(initialValues) {
          __publicField(this, _e3);
          __publicField(this, _d3);
          __publicField(this, _c3);
          /** The user-visible data, keyed directly by the wire-protocol index. */
          __publicField(this, "$items", /* @__PURE__ */ new Map());
          /** Snapshots of values that were deleted this tick (for filter visibility). */
          __publicField(this, "deletedItems", {});
          /** Monotonic counter for assigning indexes to newly-added items. */
          __publicField(this, "$refId", 0);
          /**
           * Streamable state — lazily allocated when the field is opted into
           * streaming via `t.collection(X).stream()`. See MapSchema for the
           * same pattern / rationale.
           */
          __publicField(this, "_stream");
          Object.defineProperty(this, $changes, {
            value: new ChangeTree(this),
            enumerable: false,
            writable: true
          });
          this[$childType] = void 0;
          if (initialValues) {
            initialValues.forEach((v) => this.add(v));
          }
        }
        get maxPerTick() {
          return this._stream?.maxPerTick ?? 32;
        }
        set maxPerTick(n) {
          (this._stream ?? (this._stream = createStreamableState())).maxPerTick = n;
        }
        get priority() {
          return this._stream?.priority;
        }
        set priority(fn) {
          (this._stream ?? (this._stream = createStreamableState())).priority = fn;
        }
        /**
         * Determine if a property must be filtered.
         * - If returns false, the property is NOT going to be encoded.
         * - If returns true, the property is going to be encoded.
         *
         * Encoding with "filters" happens in two steps:
         * - First, the encoder iterates over all "not owned" properties and encodes them.
         * - Then, the encoder iterates over all "owned" properties per instance and encodes them.
         */
        static [(_e3 = $changes, _d3 = $refId, _c3 = $childType, _b3 = $encoder, _a3 = $decoder, $filter)](ref, index, view2) {
          return !view2 || typeof ref[$childType] === "string" || view2.isChangeTreeVisible((ref[$getByIndex](index) ?? ref.deletedItems[index])[$changes]);
        }
        static is(type2) {
          return type2["collection"] !== void 0;
        }
        /**
         * Decoder-side factory. Skips the tracking `ChangeTree` allocation;
         * `Object.create` also bypasses the class-field initializers, so we
         * replicate the minimum slot init here. Must stay in sync with the
         * class-field declarations above.
         */
        static initializeForDecoder() {
          const self2 = Object.create(_CollectionSchema.prototype);
          self2.$items = /* @__PURE__ */ new Map();
          self2.deletedItems = {};
          self2.$refId = 0;
          self2[$childType] = void 0;
          installUntrackedChangeTree(self2);
          return self2;
        }
        add(value) {
          const index = this.$refId++;
          const changeTree = this[$changes];
          this.$items.set(index, value);
          if (changeTree.isStreamCollection) {
            if (changeTree.root !== void 0) {
              streamRouteAdd(this, changeTree.root, index);
            }
          } else {
            changeTree.change(index);
          }
          if (value[$changes] !== void 0) {
            value[$changes].setParent(this, changeTree.root, index);
          }
          return index;
        }
        at(index) {
          const key = Array.from(this.$items.keys())[index];
          return this.$items.get(key);
        }
        entries() {
          return this.$items.entries();
        }
        delete(item) {
          const entries = this.$items.entries();
          let index;
          let entry;
          while (entry = entries.next()) {
            if (entry.done) {
              break;
            }
            if (item === entry.value[1]) {
              index = entry.value[0];
              break;
            }
          }
          if (index === void 0) {
            return false;
          }
          const changeTree = this[$changes];
          if (changeTree.isStreamCollection) {
            const root = changeTree.root;
            const previousValue = this.$items.get(index);
            if (root !== void 0) {
              streamRouteRemove(this, root, this[$refId], index);
            }
            if (previousValue?.[$changes] !== void 0) {
              root?.remove(previousValue[$changes]);
            }
            this.deletedItems[index] = previousValue;
            return this.$items.delete(index);
          }
          this.deletedItems[index] = changeTree.delete(index);
          return this.$items.delete(index);
        }
        clear() {
          const changeTree = this[$changes];
          changeTree.discard();
          changeTree.forEachChild((childChangeTree, _) => {
            changeTree.root?.remove(childChangeTree);
          });
          this.$items.clear();
          changeTree.operation(OPERATION.CLEAR);
        }
        /**
         * Pool reset: empty this collection and recycle its ChangeTree WITHOUT
         * recording any wire op (the parent field's ADD/DELETE owns the wire).
         * Recurses into ref-type children. Called by Schema.reset when a pooled
         * entity has a collection field. Must already be detached from the encoder.
         */
        [$reset]() {
          const changeTree = this[$changes];
          if (changeTree.isStreamCollection) {
            throw new Error(`@colyseus/schema: cannot reset a streamed CollectionSchema (pooling not supported).`);
          }
          this.$items.forEach((value) => value?.[$reset]?.());
          this.$items.clear();
          this.deletedItems = {};
          this.$refId = 0;
          changeTree.recycle();
          this[$refId] = void 0;
        }
        has(value) {
          return Array.from(this.$items.values()).some((v) => v === value);
        }
        forEach(callbackfn) {
          this.$items.forEach((value, key, _) => callbackfn(value, key, this));
        }
        values() {
          return this.$items.values();
        }
        get size() {
          return this.$items.size;
        }
        // ────── Change tracking control (same API as Schema) ──────
        pauseTracking() {
          this[$changes].pause();
        }
        resumeTracking() {
          this[$changes].resume();
        }
        untracked(fn) {
          return this[$changes].untracked(fn);
        }
        get isTrackingPaused() {
          return this[$changes].paused;
        }
        /** Iterator */
        [Symbol.iterator]() {
          return this.$items.values();
        }
        // ────────────────────────────────────────────────────────────────────
        // Decoder-side index hooks. CollectionSchema's "key" IS the wire index,
        // so these are identity operations. Kept for protocol symmetry with
        // MapSchema (decoder calls them polymorphically).
        // ────────────────────────────────────────────────────────────────────
        setIndex(_index, _key) {
        }
        getIndex(index) {
          return index;
        }
        [$getByIndex](index) {
          return this.$items.get(index);
        }
        [$deleteByIndex](index) {
          this.$items.delete(index);
        }
        [$resyncPrune](visited, prune, keep) {
          let toDelete = null;
          this.$items.forEach((value, index) => {
            if (visited.has(index)) {
              keep(value);
              return;
            }
            (toDelete ?? (toDelete = [])).push(index);
            prune(value, index);
          });
          if (toDelete !== null) {
            for (let i = 0; i < toDelete.length; i++) {
              this[$deleteByIndex](toDelete[i]);
            }
          }
        }
        [$onEncodeEnd]() {
          for (const key in this.deletedItems) {
            delete this.deletedItems[key];
          }
        }
        // ─── Streamable interface (Encoder priority / broadcast pass) ──────
        _dropView(viewId) {
          streamDropView(this, viewId);
        }
        _unregister() {
        }
        toArray() {
          return Array.from(this.$items.values());
        }
        toJSON() {
          const values = [];
          this.forEach((value, key) => {
            values.push(typeof value["toJSON"] === "function" ? value["toJSON"]() : value);
          });
          return values;
        }
        //
        // Decoding utilities
        //
        clone(isDecoding) {
          let cloned;
          if (isDecoding) {
            cloned = Object.assign(new _CollectionSchema(), this);
          } else {
            cloned = new _CollectionSchema();
            this.forEach((value) => {
              if (value[$changes]) {
                cloned.add(value["clone"]());
              } else {
                cloned.add(value);
              }
            });
          }
          return cloned;
        }
      };
      __publicField(_CollectionSchema, _b3, encodeIndexedEntry);
      __publicField(_CollectionSchema, _a3, decodeKeyValueOperation);
      /** Integer tag read by `decodeKeyValueOperation` — see `CollectionKind`. */
      __publicField(_CollectionSchema, "COLLECTION_KIND", CollectionKind.Collection);
      CollectionSchema = _CollectionSchema;
      registerType("collection", { constructor: CollectionSchema });
      _SetSchema = class _SetSchema {
        constructor(initialValues) {
          __publicField(this, _e4);
          __publicField(this, _d4);
          __publicField(this, _c4);
          /** The user-visible data, keyed directly by the wire-protocol index. */
          __publicField(this, "$items", /* @__PURE__ */ new Map());
          /** Snapshots of values that were deleted this tick (for filter visibility). */
          __publicField(this, "deletedItems", {});
          /** Monotonic counter for assigning indexes to newly-added items. */
          __publicField(this, "$refId", 0);
          /**
           * Streamable state — lazily allocated when the field is opted into
           * streaming via `t.set(X).stream()`. See MapSchema for the same
           * pattern / rationale.
           */
          __publicField(this, "_stream");
          Object.defineProperty(this, $changes, {
            value: new ChangeTree(this),
            enumerable: false,
            writable: true
          });
          this[$childType] = void 0;
          if (initialValues) {
            initialValues.forEach((v) => this.add(v));
          }
        }
        /** Max ADD ops emitted per tick per view. Ignored outside streaming mode. */
        get maxPerTick() {
          return this._stream?.maxPerTick ?? 32;
        }
        set maxPerTick(n) {
          (this._stream ?? (this._stream = createStreamableState())).maxPerTick = n;
        }
        /** Per-view priority callback — see StreamSchema / MapSchema. */
        get priority() {
          return this._stream?.priority;
        }
        set priority(fn) {
          (this._stream ?? (this._stream = createStreamableState())).priority = fn;
        }
        /**
         * Determine if a property must be filtered.
         * - If returns false, the property is NOT going to be encoded.
         * - If returns true, the property is going to be encoded.
         *
         * Encoding with "filters" happens in two steps:
         * - First, the encoder iterates over all "not owned" properties and encodes them.
         * - Then, the encoder iterates over all "owned" properties per instance and encodes them.
         */
        static [(_e4 = $changes, _d4 = $refId, _c4 = $childType, _b4 = $encoder, _a4 = $decoder, $filter)](ref, index, view2) {
          return !view2 || typeof ref[$childType] === "string" || view2.isVisible((ref[$getByIndex](index) ?? ref.deletedItems[index])[$changes]);
        }
        static is(type2) {
          return type2["set"] !== void 0;
        }
        /**
         * Decoder-side factory. Skips the tracking `ChangeTree` allocation;
         * `Object.create` also bypasses the class-field initializers, so we
         * replicate the minimum slot init here. Must stay in sync with the
         * class-field declarations above.
         */
        static initializeForDecoder() {
          const self2 = Object.create(_SetSchema.prototype);
          self2.$items = /* @__PURE__ */ new Map();
          self2.deletedItems = {};
          self2.$refId = 0;
          self2[$childType] = void 0;
          installUntrackedChangeTree(self2);
          return self2;
        }
        add(value) {
          if (this.has(value)) {
            return false;
          }
          const index = this.$refId++;
          const changeTree = this[$changes];
          this.$items.set(index, value);
          if (changeTree.isStreamCollection) {
            if (changeTree.root !== void 0) {
              streamRouteAdd(this, changeTree.root, index);
            }
          } else {
            changeTree.change(index, OPERATION.ADD);
          }
          if (value[$changes] !== void 0) {
            value[$changes].setParent(this, changeTree.root, index);
          }
          return index;
        }
        entries() {
          return this.$items.entries();
        }
        delete(item) {
          const entries = this.$items.entries();
          let index;
          let entry;
          while (entry = entries.next()) {
            if (entry.done) {
              break;
            }
            if (item === entry.value[1]) {
              index = entry.value[0];
              break;
            }
          }
          if (index === void 0) {
            return false;
          }
          const changeTree = this[$changes];
          if (changeTree.isStreamCollection) {
            const root = changeTree.root;
            const previousValue = this.$items.get(index);
            if (root !== void 0) {
              streamRouteRemove(this, root, this[$refId], index);
            }
            if (previousValue?.[$changes] !== void 0) {
              root?.remove(previousValue[$changes]);
            }
            this.deletedItems[index] = previousValue;
            return this.$items.delete(index);
          }
          this.deletedItems[index] = changeTree.delete(index);
          return this.$items.delete(index);
        }
        clear() {
          const changeTree = this[$changes];
          changeTree.discard();
          this.$items.clear();
          changeTree.operation(OPERATION.CLEAR);
        }
        /**
         * Pool reset: empty this set and recycle its ChangeTree WITHOUT recording
         * any wire op (the parent field's ADD/DELETE owns the wire). Recurses into
         * ref-type children. Called by Schema.reset when a pooled entity has a set
         * field. The instance must already be detached from the encoder.
         */
        [$reset]() {
          const changeTree = this[$changes];
          if (changeTree.isStreamCollection) {
            throw new Error(`@colyseus/schema: cannot reset a streamed SetSchema (pooling not supported).`);
          }
          this.$items.forEach((value) => value?.[$reset]?.());
          this.$items.clear();
          this.deletedItems = {};
          this.$refId = 0;
          changeTree.recycle();
          this[$refId] = void 0;
        }
        has(value) {
          const values = this.$items.values();
          let has = false;
          let entry;
          while (entry = values.next()) {
            if (entry.done) {
              break;
            }
            if (value === entry.value) {
              has = true;
              break;
            }
          }
          return has;
        }
        forEach(callbackfn) {
          this.$items.forEach((value, key, _) => callbackfn(value, key, this));
        }
        values() {
          return this.$items.values();
        }
        get size() {
          return this.$items.size;
        }
        // ────── Change tracking control (same API as Schema) ──────
        pauseTracking() {
          this[$changes].pause();
        }
        resumeTracking() {
          this[$changes].resume();
        }
        untracked(fn) {
          return this[$changes].untracked(fn);
        }
        get isTrackingPaused() {
          return this[$changes].paused;
        }
        /** Iterator */
        [Symbol.iterator]() {
          return this.$items.values();
        }
        // ────────────────────────────────────────────────────────────────────
        // Decoder-side index hooks. SetSchema's "key" IS the wire index, so
        // these are identity operations. Kept for protocol symmetry with
        // MapSchema (decoder calls them polymorphically).
        // ────────────────────────────────────────────────────────────────────
        setIndex(_index, _key) {
        }
        getIndex(index) {
          return index;
        }
        [$getByIndex](index) {
          return this.$items.get(index);
        }
        [$deleteByIndex](index) {
          this.$items.delete(index);
        }
        [$resyncPrune](visited, prune, keep) {
          let toDelete = null;
          this.$items.forEach((value, index) => {
            if (visited.has(index)) {
              keep(value);
              return;
            }
            (toDelete ?? (toDelete = [])).push(index);
            prune(value, index);
          });
          if (toDelete !== null) {
            for (let i = 0; i < toDelete.length; i++) {
              this[$deleteByIndex](toDelete[i]);
            }
          }
        }
        [$onEncodeEnd]() {
          for (const key in this.deletedItems) {
            delete this.deletedItems[key];
          }
        }
        // ─── Streamable interface (Encoder priority / broadcast pass) ──────
        _dropView(viewId) {
          streamDropView(this, viewId);
        }
        _unregister() {
        }
        toArray() {
          return Array.from(this.$items.values());
        }
        toJSON() {
          const values = [];
          this.forEach((value, key) => {
            values.push(typeof value["toJSON"] === "function" ? value["toJSON"]() : value);
          });
          return values;
        }
        //
        // Decoding utilities
        //
        clone(isDecoding) {
          let cloned;
          if (isDecoding) {
            cloned = Object.assign(new _SetSchema(), this);
          } else {
            cloned = new _SetSchema();
            this.forEach((value) => {
              if (value[$changes]) {
                cloned.add(value["clone"]());
              } else {
                cloned.add(value);
              }
            });
          }
          return cloned;
        }
      };
      __publicField(_SetSchema, _b4, encodeIndexedEntry);
      __publicField(_SetSchema, _a4, decodeKeyValueOperation);
      /** Integer tag read by `decodeKeyValueOperation` — see `CollectionKind`. */
      __publicField(_SetSchema, "COLLECTION_KIND", CollectionKind.Set);
      SetSchema = _SetSchema;
      registerType("set", { constructor: SetSchema });
      _StreamSchema = class _StreamSchema {
        constructor() {
          __publicField(this, _e5);
          __publicField(this, _d5);
          __publicField(this, _c5);
          /**
           * Wire-keyed storage: `position → element`. Position is a monotonic
           * counter assigned by `add()` — stable identity even when elements
           * are removed, so pending/sent view state can keep using the same
           * keys across ticks. Map (not Array) so `$items.keys()` / `.values()`
           * skip removed positions without a sparse-slot check.
           */
          __publicField(this, "$items", /* @__PURE__ */ new Map());
          /** Monotonic position counter. Incremented on every `add()`. */
          __publicField(this, "$nextPosition", 0);
          /** Reverse lookup for O(1) `remove(el)`. */
          __publicField(this, "_itemIndex", /* @__PURE__ */ new Map());
          /**
           * Streamable state — holds per-view and broadcast bookkeeping. Lazily
           * allocated when the stream is attached to a Root (or when the user
           * touches `maxPerTick`). `undefined` on detached streams so
           * construction is cheap.
           */
          __publicField(this, "_stream");
          Object.defineProperty(this, $changes, {
            value: new ChangeTree(this),
            enumerable: false,
            writable: true
          });
          this[$childType] = void 0;
        }
        /** Max element ADDs emitted per encode tick (per view, or broadcast). */
        get maxPerTick() {
          return this._stream?.maxPerTick ?? 32;
        }
        set maxPerTick(n) {
          (this._stream ?? (this._stream = createStreamableState())).maxPerTick = n;
        }
        /**
         * Per-view priority callback. Initialized from the schema declaration
         * (`.priority(fn)` or `@type({ stream, priority })`); assigning here
         * overrides the class-level default for this instance. Only fires
         * during `encodeView` — broadcast mode drains FIFO.
         */
        get priority() {
          return this._stream?.priority;
        }
        set priority(fn) {
          (this._stream ?? (this._stream = createStreamableState())).priority = fn;
        }
        /**
         * Element-level visibility. Identical to SetSchema's filter: stream
         * elements are always per-view, the filter just defers to the view's
         * per-tree visibility bitmap.
         */
        static [(_e5 = $changes, _d5 = $refId, _c5 = $childType, _b5 = $encoder, _a5 = $decoder, $filter)](ref, index, view2) {
          if (!view2)
            return true;
          const value = ref[$getByIndex](index);
          if (value === void 0)
            return false;
          return view2.isVisible(value[$changes]);
        }
        static is(type2) {
          return type2 && type2["stream"] !== void 0;
        }
        /**
         * Decoder-side factory. Skips the tracking `ChangeTree` allocation;
         * `Object.create` also bypasses the class-field initializers, so we
         * replicate the minimum slot init here. Must stay in sync with the
         * class-field declarations above.
         */
        static initializeForDecoder() {
          const self2 = Object.create(_StreamSchema.prototype);
          self2.$items = /* @__PURE__ */ new Map();
          self2.$nextPosition = 0;
          self2._itemIndex = /* @__PURE__ */ new Map();
          self2[$childType] = void 0;
          installUntrackedChangeTree(self2);
          return self2;
        }
        /**
         * Append an element to the stream. Returns the assigned position,
         * or -1 if the element was already in the stream.
         */
        add(value) {
          if (this._itemIndex.has(value))
            return -1;
          const position3 = this.$nextPosition++;
          this.$items.set(position3, value);
          this._itemIndex.set(value, position3);
          const tree = this[$changes];
          const root = tree.root;
          if (value[$changes] !== void 0) {
            value[$changes].setParent(this, root, position3);
          }
          if (root !== void 0)
            streamRouteAdd(this, root, position3);
          return position3;
        }
        /**
         * Remove an element by reference. If the element was pending (never sent
         * to a view), the pending entry is dropped silently. If already sent,
         * a DELETE op is forced on next `encodeView` for that view.
         */
        remove(value) {
          const position3 = this._itemIndex.get(value);
          if (position3 === void 0)
            return false;
          this._itemIndex.delete(value);
          this.$items.delete(position3);
          const root = this[$changes].root;
          if (root !== void 0) {
            streamRouteRemove(this, root, this[$refId], position3);
            if (value[$changes] !== void 0) {
              root.remove(value[$changes]);
            }
          }
          return true;
        }
        has(value) {
          return this._itemIndex.has(value);
        }
        /** Remove every element; queue DELETE wire ops for already-sent items. */
        clear() {
          const root = this[$changes].root;
          if (root !== void 0) {
            streamRouteClear(this, root, this[$refId]);
            for (const el of this.$items.values()) {
              if (el[$changes] !== void 0) {
                root.remove(el[$changes]);
              }
            }
          }
          this.$items.clear();
          this._itemIndex.clear();
        }
        forEach(callback) {
          for (const [index, value] of this.$items)
            callback(value, index, this);
        }
        values() {
          return this.$items.values();
        }
        /**
         * Iterate `[position, value]` pairs in insertion order. Used by
         * `setParent` recursion when the stream is reassigned to a new parent.
         */
        entries() {
          return this.$items.entries();
        }
        [Symbol.iterator]() {
          return this.$items.values();
        }
        /** Live element count. */
        get size() {
          return this.$items.size;
        }
        /** Alias for `size`. */
        get length() {
          return this.$items.size;
        }
        // ────────────────────────────────────────────────────────────────────
        // Decoder / encoder plumbing — same shape as SetSchema so
        // {encode,decode}KeyValueOperation can route uniformly. StreamSchema
        // keys are identity (wire index === position), so `setIndex`/`getIndex`
        // are no-ops / identity like SetSchema.
        // ────────────────────────────────────────────────────────────────────
        setIndex(_index, _key) {
        }
        getIndex(index) {
          return index;
        }
        [$getByIndex](index) {
          return this.$items.get(index);
        }
        [$deleteByIndex](index) {
          const value = this.$items.get(index);
          if (value !== void 0) {
            this._itemIndex.delete(value);
            this.$items.delete(index);
          }
        }
        [$resyncPrune]() {
        }
        [$onEncodeEnd]() {
        }
        toArray() {
          return Array.from(this.$items.values());
        }
        toJSON() {
          const out = [];
          this.forEach((v) => {
            out.push(typeof v?.toJSON === "function" ? v.toJSON() : v);
          });
          return out;
        }
        clone(isDecoding) {
          if (isDecoding) {
            const cloned2 = Object.assign(new _StreamSchema(), this);
            return cloned2;
          }
          const cloned = new _StreamSchema();
          cloned.maxPerTick = this.maxPerTick;
          this.forEach((v) => {
            cloned.add(typeof v?.clone === "function" ? v.clone() : v);
          });
          return cloned;
        }
        // ─── Streamable interface (Encoder priority / broadcast pass) ──────
        _dropView(viewId) {
          streamDropView(this, viewId);
        }
        /** Called by Root.remove when the stream's refcount hits zero. */
        _unregister() {
        }
      };
      /**
       * Brand used by Root / StateView to detect stream trees without
       * importing this class (avoids circular deps). The `isStreamCollection`
       * ChangeTree flag (set via `inheritedFlags`) is the preferred runtime
       * check — this brand is kept for back-compat.
       */
      __publicField(_StreamSchema, "$isStream", true);
      __publicField(_StreamSchema, _b5, encodeIndexedEntry);
      __publicField(_StreamSchema, _a5, decodeKeyValueOperation);
      /** Integer tag read by `decodeKeyValueOperation` — see `CollectionKind`. */
      __publicField(_StreamSchema, "COLLECTION_KIND", CollectionKind.Stream);
      StreamSchema = _StreamSchema;
      registerType("stream", { constructor: StreamSchema });
      _a6 = $builder;
      FieldBuilder = class {
        constructor(type2) {
          __publicField(this, _a6, true);
          // Internal configuration. Declared `private` (soft-private): hidden from
          // editor autocomplete and from normal external `.field` access, but still
          // reachable at runtime via element access (e.g. `builder['_noSync']`) for
          // internal tooling/tests. Not meant to be mutated by end users.
          __publicField(this, "_type");
          __publicField(this, "_default");
          __publicField(this, "_hasDefault", false);
          __publicField(this, "_view");
          __publicField(this, "_unreliable", false);
          __publicField(this, "_patchOnly", false);
          __publicField(this, "_deprecated", false);
          __publicField(this, "_deprecatedThrows", true);
          __publicField(this, "_fullStateOnly", false);
          __publicField(this, "_stream", false);
          __publicField(this, "_optional", false);
          __publicField(this, "_noSync", false);
          __publicField(this, "_streamPriority");
          this._type = type2;
        }
        /**
         * Provide a default value for this field.
         *
         * Pass a **factory function** `() => T` to build a FRESH value per instance
         * (invoked once per construction) instead of sharing a single default — the
         * clean way to default a ref to a plain custom class, or any field that must
         * not share a mutable default across instances:
         *
         * ```ts
         * acc: t.ref(GunAccuracy).noSync().default(() => new GunAccuracy()),
         * ```
         *
         * Schema fields are never function-typed, so a function is always treated as a
         * factory. A non-function value is shared (and cloned per instance if it is
         * clone-able, e.g. a Schema/collection).
         */
        default(value) {
          this._default = value;
          this._hasDefault = true;
          return this;
        }
        /** Tag this field with a view tag (DEFAULT_VIEW_TAG when called without arg). */
        view(tag) {
          this._view = tag ?? -1;
          return this;
        }
        /**
         * Mark this field as unreliable — tick patches emit it on the unreliable
         * transport channel. Still persisted to full-sync snapshots unless also
         * tagged with `.patchOnly()`. Primitive fields only.
         *
         * The field's FIRST value still travels the reliable channel, as part of
         * the owning instance's ADD; only later mutations become unreliable. A
         * decoder cannot apply a write to a ref it has not been told about, so a
         * value emitted ahead of that ADD would be dropped — and lost for good if
         * the field is never written again.
         */
        unreliable() {
          this._unreliable = true;
          return this;
        }
        /**
         * Deliver this field on tick patches ONLY — it is never written to a
         * full-state sync (`encodeAll` / `encodeAllView`). Late-joining clients
         * see the field only after its next mutation is emitted on a patch.
         * The mirror of `.fullStateOnly()`, and orthogonal to `.unreliable()`.
         */
        patchOnly() {
          this._patchOnly = true;
          return this;
        }
        /**
         * Deliver this field in the full state sync ONLY (`encodeAll` /
         * `encodeAllView`) — it never enters a tick patch. A client receives it
         * on join (and again on a resync); writes after that are not tracked.
         * The mirror of `.patchOnly()`.
         *
         * The field itself is NOT frozen — it stays mutable server-side, only
         * its propagation stops. On a stream field (`t.stream(X).fullStateOnly()`)
         * the same rule applies per element: post-add mutations are no-ops.
         */
        fullStateOnly() {
          this._fullStateOnly = true;
          return this;
        }
        /**
         * Mark this field as **local-only** — it is typed and initialized on the
         * instance (so `.default()` and the inferred instance type still apply),
         * but is never registered for synchronization: it never enters change
         * tracking, never goes over the wire, and decoders never receive it.
         *
         * Useful for server-side scratch state, per-peer UI state, or values you
         * want on the class for typing convenience without paying any sync cost.
         *
         * Mutually exclusive with the sync-only modifiers (`.view()`,
         * `.unreliable()`, `.patchOnly()`, `.fullStateOnly()`, `.stream()`) — combining
         * them throws at `schema()` time.
         *
         * ```ts
         * const Player = schema({
         *     hp: t.uint8().default(100),          // synchronized
         *     lastInputTick: t.number().noSync(),  // local-only
         * }, 'Player');
         * ```
         */
        noSync() {
          this._noSync = true;
          return this;
        }
        /**
         * Opt a collection field into priority-batched streaming delivery —
         * ADDs drain at most `maxPerTick` per tick per view (or per broadcast
         * tick without a view). Applies to `t.map(X)` / `t.set(X)` /
         * `t.collection(X)`. Redundant on `t.stream(X)` (the factory already
         * sets this flag).
         *
         * **Not supported on `t.array(X)`.** Array positional operations
         * (`splice`, `unshift`, `reverse`) shift every subsequent index —
         * holding some ADDs back for a later tick while indexes mutate
         * underneath would produce a decoder-side state that doesn't match
         * the server. Use `t.stream(X)` (stable monotonic positions) or
         * `t.map(X).stream()` (keys never shift) instead.
         */
        stream() {
          const t2 = this._type;
          if (t2 && typeof t2 === "object" && t2.array !== void 0) {
            throw new Error(ARRAY_STREAM_NOT_SUPPORTED);
          }
          this._stream = true;
          return this;
        }
        /**
         * Attach a priority callback for per-view `encodeView` delivery. The
         * callback receives the client's StateView and the candidate element;
         * higher return values emit first. Does nothing in broadcast mode
         * (shared `encode()` drains FIFO). Only meaningful on stream fields.
         *
         * `StateView` carries no position of its own — attach whatever the
         * callback needs to sort by (`view` is loosely typed for this).
         *
         * ```ts
         * t.stream(Enemy).priority((view, enemy) =>
         *     -((enemy.x - view.x) ** 2 + (enemy.y - view.y) ** 2)
         * )
         * ```
         */
        priority(fn) {
          this._streamPriority = fn;
          return this;
        }
        /** Mark this field as deprecated. Pass `false` to silence the access error. */
        deprecated(throws = true) {
          this._deprecated = true;
          this._deprecatedThrows = throws;
          return this;
        }
        /**
         * Mark this field as optional — inferred instance type becomes
         * `T | undefined` and the property becomes omittable in initialization
         * props. Skips the auto-instantiation of collection / Schema-ref
         * defaults, so the field starts as `undefined` at runtime.
         */
        optional() {
          this._optional = true;
          return this;
        }
        /**
         * @internal — snapshot of the builder's configuration consumed by
         * `schema()`. `private` keeps it out of autocomplete; internal callers
         * reach it via element access (`builder['toDefinition']()`).
         */
        toDefinition() {
          return {
            type: this._type,
            default: this._default,
            hasDefault: this._hasDefault,
            view: this._view,
            unreliable: this._unreliable,
            patchOnly: this._patchOnly,
            deprecated: this._deprecated,
            deprecatedThrows: this._deprecatedThrows,
            fullStateOnly: this._fullStateOnly,
            stream: this._stream,
            optional: this._optional,
            noSync: this._noSync,
            streamPriority: this._streamPriority
          };
        }
      };
      arrayFactory = ((child) => new FieldBuilder({ array: resolveChild(child) }));
      mapFactory = ((child) => new FieldBuilder({ map: resolveChild(child) }));
      setFactory = ((child) => new FieldBuilder({ set: resolveChild(child) }));
      collectionFactory = ((child) => new FieldBuilder({ collection: resolveChild(child) }));
      streamFactory = ((child) => {
        const b = new FieldBuilder({ stream: resolveChild(child) });
        b["_stream"] = true;
        return b;
      });
      refFactory = ((ctor) => new FieldBuilder(ctor));
      t = Object.freeze({
        // Primitives
        string: primitive("string"),
        number: primitive("number"),
        boolean: primitive("boolean"),
        int8: primitive("int8"),
        uint8: primitive("uint8"),
        int16: primitive("int16"),
        uint16: primitive("uint16"),
        int32: primitive("int32"),
        uint32: primitive("uint32"),
        int64: primitive("int64"),
        uint64: primitive("uint64"),
        float32: primitive("float32"),
        float64: primitive("float64"),
        bigint64: primitive("bigint64"),
        biguint64: primitive("biguint64"),
        /**
         * Reference to a Schema subtype — `t.array(Item)` usually reads better, but
         * this is available when a plain ref is needed.
         *
         * The target may also be a **non-Schema custom class**. A synced ref still
         * requires it to be encodable — a `Schema` subclass, or a class retrofitted
         * with `Metadata.setFields(...)` (both carry `[Symbol.metadata]`); a bare
         * custom class is rejected at `schema()` time. A `.noSync()` (local-only)
         * field accepts ANY zero-arg class and auto-instantiates one per parent.
         */
        ref: refFactory,
        array: arrayFactory,
        map: mapFactory,
        set: setFactory,
        collection: collectionFactory,
        stream: streamFactory,
        /**
         * A bounded float quantized to a fixed-width unsigned int on the wire — half
         * (or a quarter) the bytes of a `float32` at a precision you pick. The field
         * reads/writes the float and only ever yields `dequant(q)`. {@see QuantizeOptions}
         */
        quantized: quantizedFactory,
        /**
         * Sugar for a full-circle wrapping angle in radians:
         * `t.quantized({ min: 0, max: 2π, mode: "wrap", bits })` (default 16-bit,
         * ~0.0055°/step). Any input angle is range-reduced into `[0, 2π)`. Render note:
         * lerp interpolated remotes shortest-arc (`attach({ angle: true })`) — the
         * wrap fixes the WIRE seam, not interpolation (see {@link QuantizeOptions.mode}).
         */
        angle: (opts) => quantizedFactory({ min: 0, max: Math.PI * 2, mode: "wrap", bits: opts?.bits ?? 16 })
      });
      DEFAULT_VIEW_TAG = -1;
      PRIMITIVE_TYPEOF = {
        number: "number",
        int8: "number",
        uint8: "number",
        int16: "number",
        uint16: "number",
        int32: "number",
        uint32: "number",
        int64: "number",
        uint64: "number",
        float32: "number",
        float64: "number",
        bigint64: "bigint",
        biguint64: "bigint",
        string: "string",
        boolean: "boolean"
      };
      defineTypesWarned = false;
      _Schema = class _Schema {
        // allow inherited classes to have a constructor
        constructor(arg) {
          __publicField(this, _b6);
          __publicField(this, _a7);
          _Schema.initialize(this);
          if (arg) {
            _Schema.assignProps(this, arg);
          }
        }
        /**
         * Initialize change tracking on this instance.
         * Field accessor descriptors (getter/setter) live on the prototype,
         * installed once at class-definition time. Per-instance work is limited
         * to allocating a ChangeTree and a values array.
         */
        static initialize(instance) {
          Object.defineProperty(instance, $changes, {
            value: new ChangeTree(instance),
            enumerable: false,
            writable: true
          });
          instance[$values] = [];
        }
        /**
         * Decoder-side factory. Skips the user subclass ctor entirely —
         * decoder-built instances are passive mirrors of server state, so any
         * field initializer / ctor body work would be overwritten by the
         * decoded ADDs immediately after. Assignment order matches
         * {@link Schema.initialize} so V8 assigns the same hidden class
         * ($changes, then $values), keeping decode-path ICs monomorphic even
         * when tracked and untracked instances coexist.
         *
         * The `this:` constraint pins the return type to the concrete subclass
         * when called as `Player.initializeForDecoder()`, not the base Schema.
         */
        static initializeForDecoder() {
          const inst = Object.create(this.prototype);
          installUntrackedChangeTree(inst);
          inst[$values] = [];
          return inst;
        }
        /**
         * Reset a DETACHED instance to construction defaults so it can be returned
         * to a {@link SchemaPool} and reused, avoiding the cost of `new`. Recurses
         * into ref-type fields (child Schemas / collections).
         *
         * Preconditions (enforced):
         * - The instance must be tracked (encoder-side), not a decoder mirror.
         * - The instance must NOT be shared across multiple parents.
         * - The instance must already be removed from its parent collection/field
         *   (so the encoder detached it: `root === undefined`).
         *
         * NOTE: primitive field values are NOT reset to class defaults — re-assign
         * the fields you care about when you reuse the instance (standard
         * object-pool discipline).
         */
        static reset(instance) {
          const changeTree = instance?.[$changes];
          if (changeTree === void 0 || typeof changeTree.recycle !== "function") {
            throw new Error(`@colyseus/schema: Schema.reset() requires a tracked (encoder-side) instance.`);
          }
          if (changeTree.extraParents !== void 0) {
            throw new Error(`@colyseus/schema: cannot reset a shared instance (${instance.constructor.name}) with multiple parents.`);
          }
          instance[$reset]();
        }
        /**
         * Per-instance reset primitive (the recursive worker behind
         * {@link Schema.reset}). Resets ref-type children first (depth-first),
         * then recycles this instance's ChangeTree and drops its `$refId` so a
         * re-add is assigned a fresh refId exactly like a freshly constructed
         * instance. Dropping `$refId` is what makes instance reuse
         * wire-format-identical to `new T()`.
         */
        [(_d6 = $encoder, _c6 = $decoder, _b6 = $refId, _a7 = $values, $reset)]() {
          const metadata = this.constructor[Symbol.metadata];
          const refIndexes = metadata?.[$refTypeFieldIndexes] ?? [];
          const values = this[$values];
          for (let i = 0; i < refIndexes.length; i++) {
            const child = values[refIndexes[i]];
            child?.[$reset]?.();
          }
          this[$changes].recycle();
          this[$refId] = void 0;
        }
        /**
         * Check whether `type` describes a Schema *class* (a subclass
         * constructor carrying `Symbol.metadata`, as installed by `@type`).
         * Returns false for primitive type strings like `"number"`, descriptor
         * objects like `{ map: Player }`, and Schema *instances*.
         *
         * For the instance-level check — "is this value a Schema instance?" —
         * see {@link Schema.isSchema}.
         */
        static is(type2) {
          const m = type2[Symbol.metadata];
          return typeof m === "object" && m !== null;
        }
        /**
         * Check if a value is an *instance* of Schema. Uses duck-typing on
         * `.assign` to work across multiple `@colyseus/schema` versions that
         * may be loaded in the same process (e.g. bundled server types vs.
         * client types in a p2p setup).
         *
         * For the class-level check — "is this type a Schema subclass?" —
         * see {@link Schema.is}.
         *
         * @param obj Value to check
         * @returns true if the value is a Schema instance
         */
        static isSchema(obj) {
          return typeof obj?.assign === "function";
        }
        /**
         * Track property changes. Exposed as an override point so downstream
         * tools (debuggers, transparent proxies, custom instrumentation) can
         * intercept per-field writes. Hot-path code in `annotations.ts` calls
         * `(this.constructor as typeof Schema)[$track](...)` rather than
         * `changeTree.change(...)` directly so any subclass override wins.
         */
        static [$track](changeTree, index, operation = OPERATION.ADD) {
          changeTree.change(index, operation);
        }
        /**
         * Determine if a property must be filtered.
         * - If returns false, the property is NOT going to be encoded.
         * - If returns true, the property is going to be encoded.
         *
         * Encoding with "filters" happens in two steps:
         * - First, the encoder iterates over all "not owned" properties and encodes them.
         * - Then, the encoder iterates over all "owned" properties per instance and encodes them.
         */
        static [$filter](ref, index, view2) {
          const metadata = ref.constructor[Symbol.metadata];
          const tag = metadata[index]?.tag;
          if (view2 === void 0) {
            return tag === void 0;
          } else if (tag === void 0) {
            return true;
          } else if (tag === DEFAULT_VIEW_TAG) {
            return view2.isChangeTreeVisible(ref[$changes]);
          } else {
            const tree = ref[$changes];
            return view2.hasTagOnTree(tree, tag) || view2.isFieldOpen(tree, index);
          }
        }
        /**
         * Assign properties to the instance.
         * @param props Properties to assign to the instance
         * @returns
         */
        assign(props) {
          _Schema.assignProps(this, props);
          return this;
        }
        /**
         * Metadata-driven property assignment.
         * Reads tracked fields via property access (works with prototype accessors),
         * then copies any remaining own properties for non-tracked fields.
         */
        static assignProps(target2, source) {
          const metadata = target2.constructor[Symbol.metadata];
          if (metadata && metadata[$numFields] !== void 0) {
            for (let i = 0; i <= metadata[$numFields]; i++) {
              const field = metadata[i];
              if (!field) {
                continue;
              }
              const value = source[field.name];
              if (value !== void 0) {
                target2[field.name] = value;
              }
            }
          }
          const keys = Object.keys(source);
          for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            if (metadata && metadata[key] !== void 0) {
              continue;
            }
            target2[key] = source[key];
          }
        }
        /**
         * Restore the instance from JSON data.
         * @param jsonData JSON data to restore the instance from
         * @returns
         */
        restore(jsonData) {
          const metadata = this.constructor[Symbol.metadata];
          for (const fieldIndex in metadata) {
            const field = metadata[fieldIndex];
            const fieldName = field.name;
            const fieldType = field.type;
            const value = jsonData[fieldName];
            if (value === void 0 || value === null) {
              continue;
            }
            if (typeof fieldType === "string") {
              this[fieldName] = value;
            } else if (_Schema.is(fieldType)) {
              const instance = new fieldType();
              instance.restore(value);
              this[fieldName] = instance;
            } else if (typeof fieldType === "object") {
              const collectionType = Object.keys(fieldType)[0];
              const childType = fieldType[collectionType];
              if (collectionType === "map") {
                const mapSchema = this[fieldName];
                for (const key in value) {
                  if (_Schema.is(childType)) {
                    const childInstance = new childType();
                    childInstance.restore(value[key]);
                    mapSchema.set(key, childInstance);
                  } else {
                    mapSchema.set(key, value[key]);
                  }
                }
              } else if (collectionType === "array") {
                const arraySchema = this[fieldName];
                for (let i = 0; i < value.length; i++) {
                  if (_Schema.is(childType)) {
                    const childInstance = new childType();
                    childInstance.restore(value[i]);
                    arraySchema.push(childInstance);
                  } else {
                    arraySchema.push(value[i]);
                  }
                }
              }
            }
          }
          return this;
        }
        /**
         * (Server-side): Flag a property to be encoded for the next patch.
         * @param instance Schema instance
         * @param property string representing the property name, or number representing the index of the property.
         * @param operation OPERATION to perform (detected automatically)
         */
        setDirty(property, operation) {
          const metadata = this.constructor[Symbol.metadata];
          this[$changes].change(metadata[metadata[property]].index, operation);
        }
        // ────────────────────────────────────────────────────────────────────
        // Change-tracking control API
        //
        // By default, every mutation to a @type() property is automatically
        // recorded as a change. These methods let you opt out for bulk-load
        // scenarios or custom batching.
        //
        // @example
        //   // Bulk-load without emitting changes:
        //   player.untracked(() => {
        //     player.hp = 100;
        //     player.name = "alice";
        //   });
        //
        //   // Pause / resume pattern:
        //   player.pauseTracking();
        //   player.hp = 100;   // not tracked
        //   player.resumeTracking();
        //   player.hp = 50;    // tracked
        // ────────────────────────────────────────────────────────────────────
        /** Stop recording mutations until resumeTracking() is called. */
        pauseTracking() {
          this[$changes].pause();
        }
        /** Re-enable automatic change tracking. */
        resumeTracking() {
          this[$changes].resume();
        }
        /**
         * Run `fn` with change tracking paused, then resume.
         * Returns the function's return value. Safe to nest.
         */
        untracked(fn) {
          return this[$changes].untracked(fn);
        }
        /** True while tracking is paused. */
        get isTrackingPaused() {
          return this[$changes].paused;
        }
        clone() {
          const cloned = Object.create(this.constructor.prototype);
          _Schema.initialize(cloned);
          const metadata = this.constructor[Symbol.metadata];
          for (const fieldIndex in metadata) {
            const field = metadata[fieldIndex].name;
            if (typeof this[field] === "object" && typeof this[field]?.clone === "function") {
              cloned[field] = this[field].clone();
            } else {
              cloned[field] = this[field];
            }
          }
          return cloned;
        }
        toJSON() {
          const obj = {};
          const metadata = this.constructor[Symbol.metadata];
          for (const index in metadata) {
            const field = metadata[index];
            const fieldName = field.name;
            if (!field.deprecated && this[fieldName] !== null && typeof this[fieldName] !== "undefined") {
              obj[fieldName] = typeof this[fieldName]["toJSON"] === "function" ? this[fieldName]["toJSON"]() : this[fieldName];
            }
          }
          return obj;
        }
        /**
         * Used in tests only
         * @internal
         */
        discardAllChanges() {
          this[$changes].discardAll();
        }
        [$getByIndex](index) {
          const metadata = this.constructor[Symbol.metadata];
          return this[metadata[index].name];
        }
        [$deleteByIndex](index) {
          const metadata = this.constructor[Symbol.metadata];
          this[metadata[index].name] = void 0;
        }
        /**
         * Inspect the `refId` of all Schema instances in the tree. Optionally display the contents of the instance.
         *
         * @param ref Schema instance
         * @param showContents display JSON contents of the instance
         * @returns
         */
        static debugRefIds(ref, showContents = false, level = 0, decoder2, keyPrefix = "") {
          const contents = showContents ? ` - ${JSON.stringify(ref.toJSON())}` : "";
          const changeTree = ref[$changes];
          const refId = ref[$refId];
          const count = decoder2 ? decoder2.root.refCount[refId] : changeTree.refCount;
          const refCount = count > 1 ? ` [\xD7${count}]` : "";
          let output = `${getIndent(level)}${keyPrefix}${ref.constructor.name} (refId: ${refId})${refCount}${contents}
`;
          changeTree.forEachChild((childChangeTree, indexOrKey) => {
            let key = indexOrKey;
            if (typeof indexOrKey === "number" && ref["$indexes"]) {
              key = ref["$indexes"].get(indexOrKey) ?? indexOrKey;
            }
            const keyPrefix2 = ref["forEach"] !== void 0 && key !== void 0 ? `["${key}"]: ` : "";
            output += this.debugRefIds(childChangeTree.ref, showContents, level + 1, decoder2, keyPrefix2);
          });
          return output;
        }
        /**
         * @param changeSet
         *  - "changes": iterate the current-tick dirty queue (per-tick encode order)
         *  - "allChanges" / "allFilteredChanges" (legacy): structurally walk the
         *    tree in DFS preorder (matches the order in which full-sync emits
         *    trees). The two legacy modes differ by which side of the filter
         *    split they include.
         */
        static debugRefIdEncodingOrder(ref, changeSet = "allChanges") {
          const encodeOrder = [];
          const rootChangeTree = ref[$changes];
          if (changeSet === "changes") {
            let current = rootChangeTree.root.changes?.next;
            while (current) {
              if (current.changeTree) {
                encodeOrder.push(current.changeTree.ref[$refId]);
              }
              current = current.next;
            }
            return encodeOrder;
          }
          const wantFiltered = changeSet === "allFilteredChanges";
          const visited = /* @__PURE__ */ new Set();
          const walk = (changeTree) => {
            if (visited.has(changeTree))
              return;
            visited.add(changeTree);
            if (changeTree.isFiltered === wantFiltered) {
              encodeOrder.push(changeTree.ref[$refId]);
            }
            changeTree.forEachChild((child, _) => walk(child));
          };
          walk(rootChangeTree);
          return encodeOrder;
        }
        static debugRefIdsFromDecoder(decoder2) {
          return this.debugRefIds(decoder2.state, false, 0, decoder2);
        }
        /**
         * Return a string representation of the changes on a Schema instance.
         * The list of changes is cleared after each encode.
         *
         * @param instance Schema instance
         * @param isEncodeAll Return "full encode" instead of current change set.
         * @returns
         */
        static debugChanges(instance, isEncodeAll = false) {
          const changeTree = instance[$changes];
          const label = isEncodeAll ? "allChanges" : "changes";
          let output = `${instance.constructor.name} (${instance[$refId]}) -> .${label}:
`;
          if (isEncodeAll) {
            changeTree.forEachLive((index) => {
              output += `- [${index}]: ADD (${JSON.stringify(changeTree.getValue(Number(index), true))})
`;
            });
          } else {
            changeTree.forEach((index, op) => {
              if (index < 0 || !op)
                return;
              output += `- [${index}]: ${OPERATION[op]} (${JSON.stringify(changeTree.getValue(Number(index), false))})
`;
            });
          }
          return output;
        }
      };
      __publicField(_Schema, _d6, encodeSchemaOperation);
      __publicField(_Schema, _c6, decodeSchemaOperation);
      Schema = _Schema;
      shadowMetadata(Schema);
      $refIdDescriptor$1 = { value: 0, enumerable: false, writable: true };
      _movedToTail = /* @__PURE__ */ new Set();
      Root = class {
        constructor(types, startRefId = 0) {
          __publicField(this, "types");
          /**
           * Monotonic refId counter. RefIds are never recycled — a refId is a
           * stable identity for the lifetime of the room, so a client that
           * missed DELETEs (reconnect) can never see an old id rebound to a
           * different instance. DevMode reads/writes this across HMR cycles.
           */
          __publicField(this, "nextUniqueId", 0);
          __publicField(this, "changeTrees", {});
          /**
           * Queue of all ChangeTrees with reliable dirty state. Per-tick encode()
           * walks this queue; per-view encodeView() walks it too (filtering at
           * emission time via tree.isFiltered + per-field @view tag).
           */
          __publicField(this, "changes", createChangeTreeList());
          /**
           * Queue of all ChangeTrees with unreliable dirty state. Walked by
           * `Encoder.encodeUnreliable` / `encodeUnreliableView`. A tree may live
           * in both queues when the Schema has both reliable and unreliable
           * fields dirty at the same time.
           */
          __publicField(this, "unreliableChanges", createChangeTreeList());
          /**
           * Trees whose parent-edge set changed this tick (instance sharing
           * gained or lost an edge). The encoder drains this before emission —
           * `inheritedFlags.drainFilterRefresh` re-derives each tree's filter
           * state against the then-settled containers. Only populated when the
           * TypeContext has any @view/@stream field.
           */
          __publicField(this, "pendingFilterRefresh", []);
          /**
           * Free-list of ChangeTreeNode objects. Both queues share this pool —
           * a node carries no queue affinity, only `{ changeTree, prev, next, position }`.
           * Reusing nodes turns ~1,250 per-tick allocations (in bench) into 0.
           */
          __publicField(this, "_nodePool", []);
          /**
           * View ID allocator for StateView visibility bitmaps on ChangeTree.
           * Each new StateView claims the lowest free ID; releaseViewId() puts
           * the ID back. Avoids unbounded bitmap growth across long-running rooms
           * with view churn (clients joining/leaving).
           */
          __publicField(this, "_nextViewId", 0);
          __publicField(this, "_freeViewIds", []);
          /**
           * Currently-bound StateViews, keyed by view ID and held via `WeakRef`
           * so the FinalizationRegistry backstop in StateView still works when
           * the user forgets `dispose()`. Callers must iterate via
           * `forEachActiveView`, which prunes dead entries.
           */
          __publicField(this, "activeViews", /* @__PURE__ */ new Map());
          /**
           * Streamable collections attached under this Root — `StreamSchema`
           * plus any collection opted into streaming via `.stream()` on the
           * builder. Encoder.encodeView / broadcast pass iterates this set to
           * dispatch per-view / per-tick budget gates.
           */
          __publicField(this, "streamTrees", /* @__PURE__ */ new Set());
          this.types = types;
          this.nextUniqueId = startRefId;
        }
        /**
         * Reference count of every live tree, keyed by refId. Debug/test aid:
         * materialized from `ChangeTree.refCount` on each access (O(trees)) —
         * read `ref[$changes].refCount` for a single instance.
         */
        get refCount() {
          const counts = {};
          for (const refId in this.changeTrees) {
            counts[refId] = this.changeTrees[refId].refCount;
          }
          return counts;
        }
        enqueueFilterRefresh(tree) {
          if (!this.types.hasFilters)
            return;
          if (tree.flags & PENDING_FILTER_REFRESH)
            return;
          tree.flags |= PENDING_FILTER_REFRESH;
          this.pendingFilterRefresh.push(tree);
        }
        /** Allocate a fresh view ID (lowest available). */
        acquireViewId() {
          return this._freeViewIds.length > 0 ? this._freeViewIds.pop() : this._nextViewId++;
        }
        /** Return a view ID to the freelist for reuse. */
        releaseViewId(id) {
          this._freeViewIds.push(id);
        }
        registerView(view2) {
          this.activeViews.set(view2.id, new WeakRef(view2));
        }
        unregisterView(view2) {
          this.activeViews.delete(view2.id);
          const id = view2.id;
          for (const stream of this.streamTrees) {
            stream._dropView(id);
          }
        }
        /**
         * Iterate all live StateViews bound to this Root. Prunes entries
         * whose underlying view has been garbage collected without an
         * explicit `dispose()`.
         */
        forEachActiveView(cb) {
          for (const [id, ref] of this.activeViews) {
            const view2 = ref.deref();
            if (view2 === void 0) {
              this.activeViews.delete(id);
              for (const stream of this.streamTrees)
                stream._dropView(id);
              continue;
            }
            cb(view2);
          }
        }
        registerStream(stream) {
          this.streamTrees.add(stream);
        }
        unregisterStream(stream) {
          this.streamTrees.delete(stream);
        }
        add(changeTree) {
          const ref = changeTree.ref;
          if (ref[$refId] === void 0) {
            const desc = changeTree.encDescriptor;
            if (!desc.accessorsChecked) {
              desc.accessorsChecked = true;
              warnShadowedAccessor(ref);
            }
            $refIdDescriptor$1.value = this.nextUniqueId++;
            Object.defineProperty(ref, $refId, $refIdDescriptor$1);
          }
          const refId = ref[$refId];
          const isNewChangeTree = this.changeTrees[refId] === void 0;
          if (isNewChangeTree) {
            this.changeTrees[refId] = changeTree;
          }
          if (changeTree.needsRestage) {
            changeTree.needsRestage = false;
            changeTree.forEachLiveWithCtx(changeTree, restageLiveCb);
          }
          const previousRefCount = isNewChangeTree ? 0 : changeTree.refCount;
          changeTree.refCount = previousRefCount + 1;
          if (previousRefCount > 0)
            this.enqueueFilterRefresh(changeTree);
          return isNewChangeTree;
        }
        remove(changeTree) {
          const refCount = changeTree.refCount - 1;
          if (refCount <= 0) {
            changeTree.root = void 0;
            delete this.changeTrees[changeTree.ref[$refId]];
            if (changeTree.isStreamCollection) {
              const streamable = changeTree.ref;
              streamable._unregister?.();
              this.unregisterStream(streamable);
            }
            this.removeFromQueue(changeTree);
            this.removeFromUnreliableQueue(changeTree);
            changeTree.refCount = 0;
            changeTree.needsRestage = true;
            changeTree.forEachChild((child, _) => {
              if (child.removeParent(changeTree.ref)) {
                if (child.parentRef === void 0 || child.refCount > 0) {
                  this.remove(child);
                } else {
                  this.moveNextToParent(child);
                }
              }
            });
          } else {
            changeTree.refCount = refCount;
            this.enqueueFilterRefresh(changeTree);
            this.recursivelyMoveNextToParent(changeTree);
          }
          return refCount;
        }
        /**
         * Move `tree` and its queued descendants to the back of the change queues,
         * in pre-order: behind every parent that may introduce them this tick.
         */
        moveSubtreeToTail(tree) {
          moveSubtreeToTailVisit(this, tree);
          _movedToTail.clear();
        }
        /** Move `tree` to the back of the change queues it is in. */
        moveToTail(tree) {
          if (tree.changesNode !== void 0)
            this._moveToTail(this.changes, tree.changesNode);
          if (tree.unreliableChangesNode !== void 0)
            this._moveToTail(this.unreliableChanges, tree.unreliableChangesNode);
        }
        recursivelyMoveNextToParent(changeTree) {
          this.moveNextToParent(changeTree);
          changeTree.forEachChild((child, _) => this.recursivelyMoveNextToParent(child));
        }
        moveNextToParent(changeTree) {
          if (changeTree.changesNode) {
            this._moveNextToParentInList(this.changes, changeTree, changeTree.changesNode, "changesNode");
          }
          if (changeTree.unreliableChangesNode) {
            this._moveNextToParentInList(this.unreliableChanges, changeTree, changeTree.unreliableChangesNode, "unreliableChangesNode");
          }
        }
        _moveNextToParentInList(changeSet, changeTree, node, nodeField) {
          const parent = changeTree.parent;
          if (!parent || !parent[$changes])
            return;
          const parentNode = parent[$changes][nodeField];
          if (!parentNode || parentNode === node)
            return;
          if (node.position > parentNode.position)
            return;
          this._moveToTail(changeSet, node);
        }
        /** Unlink `node` and re-append it with a fresh max position (the order stays append-only). */
        _moveToTail(changeSet, node) {
          if (changeSet.tail === node)
            return;
          if (node.prev) {
            node.prev.next = node.next;
          } else {
            changeSet.next = node.next;
          }
          if (node.next) {
            node.next.prev = node.prev;
          } else {
            changeSet.tail = node.prev;
          }
          node.prev = changeSet.tail;
          node.next = void 0;
          changeSet.tail.next = node;
          changeSet.tail = node;
          node.position = changeSet.nextPosition++;
        }
        enqueueChangeTree(changeTree, existingNode = changeTree.changesNode) {
          if (existingNode) {
            return;
          }
          changeTree.changesNode = this._appendToList(this.changes, changeTree);
        }
        enqueueUnreliable(changeTree, existingNode = changeTree.unreliableChangesNode) {
          if (existingNode) {
            return;
          }
          changeTree.unreliableChangesNode = this._appendToList(this.unreliableChanges, changeTree);
        }
        _appendToList(list, changeTree) {
          const pool = this._nodePool;
          let node;
          if (pool.length > 0) {
            node = pool.pop();
            node.changeTree = changeTree;
            node.next = void 0;
            node.prev = void 0;
          } else {
            node = { changeTree, next: void 0, prev: void 0, position: 0 };
          }
          if (!list.next) {
            list.nextPosition = 0;
            list.next = node;
            list.tail = node;
          } else {
            node.prev = list.tail;
            list.tail.next = node;
            list.tail = node;
          }
          node.position = list.nextPosition++;
          return node;
        }
        /**
         * Release a detached node back to the free-list. Caller must have
         * already unlinked it from any list and cleared the changeTree's
         * pointer to it. Clears `changeTree`/`prev`/`next` so the pool
         * doesn't retain references through the GC root.
         */
        releaseNode(node) {
          node.changeTree = void 0;
          node.prev = void 0;
          node.next = void 0;
          this._nodePool.push(node);
        }
        removeFromQueue(changeTree) {
          return this._removeNode(this.changes, changeTree, changeTree.changesNode, "changesNode");
        }
        removeFromUnreliableQueue(changeTree) {
          return this._removeNode(this.unreliableChanges, changeTree, changeTree.unreliableChangesNode, "unreliableChangesNode");
        }
        _removeNode(changeSet, changeTree, node, nodeField) {
          if (!node || node.changeTree !== changeTree)
            return false;
          if (node.prev) {
            node.prev.next = node.next;
          } else {
            changeSet.next = node.next;
          }
          if (node.next) {
            node.next.prev = node.prev;
          } else {
            changeSet.tail = node.prev;
          }
          changeTree[nodeField] = void 0;
          this.releaseNode(node);
          return true;
        }
      };
      _disposeRegistry = new FinalizationRegistry(({ root, id, slot, bit }) => {
        _clearViewBitFromAllTrees(root, slot, bit);
        root.activeViews.delete(id);
        for (const stream of root.streamTrees)
          stream._dropView(id);
        root.releaseViewId(id);
      });
      ARRAY_SNAPSHOT = -1;
      StateView = class {
        constructor(iterable = false) {
          __publicField(this, "iterable");
          /**
           * Iterable list of items that are visible to this view
           * (Available only if constructed with `iterable: true`)
           */
          __publicField(this, "items");
          /**
           * Unique ID assigned by the Root that owns this view's encoder. Used
           * to address per-StateView visibility bits stored on each ChangeTree.
           * Lazily allocated on first `add()` because the StateView itself
           * doesn't know its Root until then.
           */
          __publicField(this, "id", -1);
          __publicField(this, "_root");
          /** Cached `id >> 5` and `1 << (id & 31)` for the hot encode-loop check. */
          __publicField(this, "_slot", 0);
          __publicField(this, "_bit", 0);
          /**
           * Per-tree custom-tag membership lives on each ChangeTree's `tagViews`
           * map (keyed by tag, value is a per-view bitmap). The StateView only
           * needs its slot/bit pair to read/write it. Replaces the legacy
           * `tags: WeakMap<ChangeTree, Set<number>>` allocation per (view, tree).
           */
          /**
           * Manual "ADD" operations for changes per ChangeTree, specific to this view.
           * (Used to force encoding a property even if it was not changed.)
           *
           * Inner storage is a Map so the encode loop in `encodeView` can iterate
           * directly with numeric keys — the legacy `{[index]: OPERATION}` shape
           * forced an `Object.keys(...)` allocation + `Number(key)` parse per ref.
           *
           * Inner keys are numbers (Schema field indexes, MapSchema journal
           * indexes, Set/Collection indexes, stream positions — all stable within
           * a tick), EXCEPT element bindings under a ref-typed ArraySchema parent,
           * which are keyed by the child's ChangeTree. An array wire slot captured
           * at `view.add()` time goes stale if the array reindexes (unshift /
           * reverse / move) later in the same tick — identity keys let
           * `encodeView` resolve the CURRENT slot at drain time instead.
           */
          __publicField(this, "changes", /* @__PURE__ */ new Map());
          this.iterable = iterable;
          if (iterable) {
            this.items = [];
          }
        }
        /**
         * Lazily bind this view to a Root and acquire a view ID. Called on
         * the first add() because StateView is constructed before its target
         * Root is known.
         */
        _bindRoot(root) {
          if (this._root !== void 0)
            return;
          this._root = root;
          this.id = root.acquireViewId();
          this._slot = this.id >> 5;
          this._bit = 1 << (this.id & 31);
          root.registerView(this);
          _disposeRegistry.register(this, { root, id: this.id, slot: this._slot, bit: this._bit }, this);
        }
        /**
         * Release this view's ID back to the Root for reuse, AND clear all
         * visibility bits this view set on any ChangeTree. The clear is
         * essential — without it, a future view that acquires this same ID
         * would inherit our visibility state and see things it shouldn't
         * (privacy bug). Documented in StateViewInternals.test.ts.
         *
         * Optional API but strongly recommended on client-leave; otherwise
         * the FinalizationRegistry backstop runs at GC (non-deterministic).
         */
        dispose() {
          if (this._root === void 0)
            return;
          this._root.unregisterView(this);
          _clearViewBitFromAllTrees(this._root, this._slot, this._bit);
          this._root.releaseViewId(this.id);
          _disposeRegistry.unregister(this);
          this._root = void 0;
          this.id = -1;
        }
        // ──────────────────────────────────────────────────────────────────
        // Per-tree visibility bitmap helpers. Replace the old WeakSet ops
        // with O(1) bitwise ops on a chunked number[] stored on each tree.
        // ──────────────────────────────────────────────────────────────────
        /** True iff this view can see `tree`. */
        isVisible(tree) {
          const arr = tree.visibleViews;
          const slot = this._slot;
          return arr !== void 0 && slot < arr.length && (arr[slot] & this._bit) !== 0;
        }
        /** Mark `tree` as visible to this view. */
        markVisible(tree) {
          const slot = this._slot;
          let arr = tree.visibleViews;
          if (arr === void 0) {
            arr = tree.visibleViews = [];
          }
          while (arr.length <= slot)
            arr.push(0);
          arr[slot] |= this._bit;
        }
        /**
         * `markVisible`, plus the tree's primitive-element collections — they
         * don't share visibility lazily (see `_sharesEligible`). Not for `_add`'s
         * walk: it reads a child's bit as "already bootstrapped".
         */
        grantVisible(tree) {
          this.markVisible(tree);
          const desc = tree.encDescriptor;
          const fields = desc.viewInheritFields;
          if (fields === void 0)
            return;
          const ref = tree.ref;
          const values = ref[$values];
          for (let i = 0; i < fields.length; i++) {
            const index = fields[i];
            const value = values[index] ?? ref[desc.names[index]];
            if (value)
              this.markVisible(value[$changes]);
          }
        }
        /** Clear visibility bit. */
        unmarkVisible(tree) {
          const arr = tree.visibleViews;
          if (arr === void 0)
            return;
          const slot = this._slot;
          if (slot < arr.length)
            arr[slot] &= ~this._bit;
        }
        /** True iff this view is subscribed to `tree`. */
        isSubscribed(tree) {
          const arr = tree.subscribedViews;
          const slot = this._slot;
          return arr !== void 0 && slot < arr.length && (arr[slot] & this._bit) !== 0;
        }
        /** Set the subscription bit on `tree`. */
        _setSubscribed(tree) {
          const slot = this._slot;
          let arr = tree.subscribedViews;
          if (arr === void 0) {
            arr = tree.subscribedViews = [];
          }
          while (arr.length <= slot)
            arr.push(0);
          arr[slot] |= this._bit;
        }
        /** Clear the subscription bit on `tree`. */
        _clearSubscribed(tree) {
          const arr = tree.subscribedViews;
          if (arr === void 0)
            return;
          const slot = this._slot;
          if (slot < arr.length)
            arr[slot] &= ~this._bit;
        }
        // ──────────────────────────────────────────────────────────────────
        // Per-tag, per-view bitmap. Replaces the legacy
        // `tags: WeakMap<ChangeTree, Set<number>>` storage. Hot read site is
        // `Schema.ts` filter check — `hasTagOnTree` is O(1) bitwise.
        // ──────────────────────────────────────────────────────────────────
        /**
         * True iff this view shares at least one tag bit with `tree`.
         *
         * `tagViews` is keyed by individual power-of-two bits (custom tags must
         * be powers of two; `@view(A|B)` field masks are decomposed on store).
         * A field whose mask is `tag` is visible if the view was `add()`ed with
         * any overlapping bit — so we walk `tag`'s set bits and return on the
         * first match. Passing DEFAULT_VIEW_TAG (-1, all bits) answers "does
         * this view hold ANY custom tag on the tree".
         */
        hasTagOnTree(tree, tag) {
          const map = tree.tagViews;
          if (map === void 0)
            return false;
          const slot = this._slot;
          const bit = this._bit;
          for (let bits = tag; bits !== 0; bits &= bits - 1) {
            const arr = map.get(bits & -bits);
            if (arr !== void 0 && slot < arr.length && (arr[slot] & bit) !== 0)
              return true;
          }
          return false;
        }
        /** Mark `tree` as carrying `tag` (each of its bits) for this view. */
        addTag(tree, tag) {
          if (tag === DEFAULT_VIEW_TAG)
            return;
          let map = tree.tagViews;
          if (map === void 0) {
            map = tree.tagViews = /* @__PURE__ */ new Map();
          }
          const slot = this._slot;
          const bit = this._bit;
          for (let bits = tag; bits > 0; bits &= bits - 1) {
            const b = bits & -bits;
            let arr = map.get(b);
            if (arr === void 0) {
              arr = [];
              map.set(b, arr);
            }
            while (arr.length <= slot)
              arr.push(0);
            arr[slot] |= bit;
          }
        }
        /** Clear each of `tag`'s bits for this view on `tree`. */
        removeTag(tree, tag) {
          if (tag === DEFAULT_VIEW_TAG)
            return;
          const map = tree.tagViews;
          if (map === void 0)
            return;
          const slot = this._slot;
          const clearMask = ~this._bit;
          for (let bits = tag; bits > 0; bits &= bits - 1) {
            const arr = map.get(bits & -bits);
            if (arr !== void 0 && slot < arr.length)
              arr[slot] &= clearMask;
          }
        }
        /**
         * True if a nested `add()` without its tag opened `tree`'s `@view(N)`
         * field `index` for this view (see `addParentOf`), and the view sees the
         * ref the field holds now.
         */
        isFieldOpen(tree, index) {
          if ((tree.flags & HAS_OPEN_FIELD) === 0)
            return false;
          const arr = tree.tagViews?.get(~index);
          const slot = this._slot;
          if (arr === void 0 || slot >= arr.length || (arr[slot] & this._bit) === 0)
            return false;
          const ref = tree.ref;
          const child = (ref[$values][index] ?? ref[tree.encDescriptor.names[index]])?.[$changes];
          return child !== void 0 && this.isVisible(child);
        }
        /** Record that an `add()` opened `tree`'s `@view(N)` field `index` for this view. */
        _openField(tree, index) {
          tree.flags |= HAS_OPEN_FIELD;
          let map = tree.tagViews;
          if (map === void 0)
            map = tree.tagViews = /* @__PURE__ */ new Map();
          let arr = map.get(~index);
          if (arr === void 0)
            map.set(~index, arr = []);
          const slot = this._slot;
          while (arr.length <= slot)
            arr.push(0);
          arr[slot] |= this._bit;
        }
        /** Clear ALL tag bits this view holds on `tree` (used when the per-tag isn't known). */
        removeAllTagsOnTree(tree) {
          const map = tree.tagViews;
          if (map === void 0)
            return;
          const slot = this._slot;
          const clearMask = ~this._bit;
          map.forEach((arr) => {
            if (slot < arr.length)
              arr[slot] &= clearMask;
          });
        }
        // TODO: allow to set multiple tags at once
        add(obj, tag = DEFAULT_VIEW_TAG, checkIncludeParent = true) {
          return this._add(
            obj,
            tag,
            checkIncludeParent,
            /* _skipStreamRouting */
            false
          );
        }
        /**
         * Internal: force-ship an object through `view.changes` without
         * applying stream-element routing. Called by `Encoder._emitStreamPriority`
         * when it's draining `_pendingByView` — the element is already out of
         * pending at that point, so re-routing back into pending would be a
         * loop. User code should always call `add()`.
         */
        _addImmediate(obj, tag = DEFAULT_VIEW_TAG) {
          this._add(
            obj,
            tag,
            /* checkIncludeParent */
            true,
            /* _skipStreamRouting */
            true
          );
        }
        _add(obj, tag, checkIncludeParent, _skipStreamRouting) {
          const changeTree = obj?.[$changes];
          if (!changeTree) {
            console.warn(`StateView#add(): expected a Schema instance or collection, received ${describeArg(obj)}`);
            return false;
          }
          const parentChangeTree = changeTree.parent;
          if (!parentChangeTree && obj[$refId] !== 0) {
            throw new Error(`Cannot add a detached instance to the StateView. Make sure to assign the "${changeTree.ref.constructor.name}" instance to the state before calling view.add()`);
          }
          if (this._root === void 0 && changeTree.root !== void 0) {
            this._bindRoot(changeTree.root);
          }
          const parentStreamTree = parentChangeTree?.[$changes];
          if (!_skipStreamRouting && parentStreamTree?.isStreamCollection) {
            streamEnqueueForView(parentChangeTree, this.id, changeTree.parentIndex);
            return true;
          }
          const metadata = obj.constructor[Symbol.metadata];
          const wasVisible = this.isVisible(changeTree);
          if (this.iterable && checkIncludeParent && (!wasVisible || this.items.indexOf(obj) === -1)) {
            this.items.push(obj);
          }
          this.markVisible(changeTree);
          if (checkIncludeParent && parentChangeTree) {
            this.addParentOf(changeTree, tag);
          }
          if (!wasVisible && !changeTree.isNew)
            this._syncGatedEdges(changeTree, true);
          if (!_skipStreamRouting && changeTree.isStreamCollection) {
            return true;
          }
          if (tag === DEFAULT_VIEW_TAG && changeTree.isNew) {
            this._markSubtreeVisible(changeTree, tag);
            return false;
          }
          let changes = this.changes.get(obj[$refId]);
          if (changes === void 0) {
            changes = /* @__PURE__ */ new Map();
            this.changes.set(obj[$refId], changes);
          }
          let isChildAdded = false;
          const tags = changeTree.encDescriptor.tags;
          const tagOnly = tag !== DEFAULT_VIEW_TAG && wasVisible;
          changeTree.forEachChild((change, index) => {
            const fieldTag = tags[index];
            if (fieldTag === void 0 || fieldTag === DEFAULT_VIEW_TAG) {
              if (tagOnly && change.isFiltered && !this.isChangeTreeVisible(change))
                return;
            } else if (tag === DEFAULT_VIEW_TAG || (fieldTag & tag) === 0) {
              return;
            }
            if (this.add(change.ref, tag, false)) {
              isChildAdded = true;
            }
          });
          if (tag !== DEFAULT_VIEW_TAG) {
            this.addTag(changeTree, tag);
            const byTag = metadata?.[$fieldIndexesByViewTag];
            if (byTag !== void 0) {
              for (let bits = tag; bits > 0; bits &= bits - 1) {
                byTag[bits & -bits]?.forEach((index) => {
                  if (changeTree.getChange(index) !== OPERATION.DELETE) {
                    changes.set(index, OPERATION.ADD);
                  }
                });
              }
            }
          }
          if (!tagOnly && (!changeTree.isNew || isChildAdded)) {
            if (changeTree.isArray && typeof changeTree.refTarget[$childType] !== "string") {
              if (changeTree.refTarget.items.length > 0) {
                changes.set(ARRAY_SNAPSHOT, OPERATION.ADD);
                isChildAdded = true;
              }
            } else {
              const tags2 = changeTree.encDescriptor.tags;
              changeTree.forEachLive((index) => {
                const tagAtIndex = tags2[index];
                if (tagAtIndex === void 0 || // "all change" with no tag
                tagAtIndex === DEFAULT_VIEW_TAG || // visible to all clients
                tag !== DEFAULT_VIEW_TAG && (tagAtIndex & tag) !== 0) {
                  changes.set(index, OPERATION.ADD);
                  isChildAdded = true;
                }
              });
            }
          }
          return isChildAdded;
        }
        /**
         * Walk an isNew subtree marking each descendant visible. Counterpart
         * to the `_add()` fast path: skips `view.changes` allocations because
         * the shared encode pass emits the whole fresh subtree structurally
         * — the view pass just needs visibility bits to let those emissions
         * through the per-tree filter.
         *
         * Preserves the `@view()`-tag filter from `_add`'s forEachChild: a
         * Schema descendant behind a non-matching field tag is skipped so
         * tagged fields don't leak into a default-tag view. Collections have
         * no per-field tags (`encDescriptor.tags` is empty), so the filter
         * is a no-op for collection children.
         *
         * If a descendant has `isNew=false` (rare: a detached sub-collection
         * was re-attached to a fresh parent), fall back to the full `_add`
         * path for that branch so its cumulative state is emitted correctly.
         */
        _markSubtreeVisible(tree, tag) {
          const tags = tree.encDescriptor.tags;
          tree.forEachChild((child, index) => {
            const fieldTag = tags[index];
            if (fieldTag !== void 0) {
              const tagMatch = fieldTag === DEFAULT_VIEW_TAG || tag !== DEFAULT_VIEW_TAG && (fieldTag & tag) !== 0;
              if (!tagMatch)
                return;
            }
            if (child.isNew) {
              this.markVisible(child);
              this._markSubtreeVisible(child, tag);
            } else {
              this._add(child.ref, tag, false, false);
            }
          });
        }
        addParentOf(childChangeTree, tag) {
          const changeTree = childChangeTree.parent[$changes];
          const parentIndex = childChangeTree.parentIndex;
          const parentChangeTree = changeTree.parent?.[$changes];
          if (parentChangeTree) {
            this.addParentOf(changeTree, tag);
          }
          let revealed = false;
          if (!this.isChangeTreeVisible(changeTree)) {
            if (changeTree.isNew) {
              this.grantVisible(changeTree);
            } else {
              this.markVisible(changeTree);
              this._syncGatedEdges(changeTree, true);
              revealed = true;
            }
          }
          if (changeTree.hasFilteredFields && changeTree.getChange(parentIndex) !== OPERATION.DELETE) {
            let changes = this.changes.get(changeTree.ref[$refId]);
            if (changes === void 0) {
              changes = /* @__PURE__ */ new Map();
              this.changes.set(changeTree.ref[$refId], changes);
            }
            const parentFieldTag = changeTree.encDescriptor.tags[parentIndex];
            if (parentFieldTag !== void 0 && parentFieldTag !== DEFAULT_VIEW_TAG) {
              if (tag !== DEFAULT_VIEW_TAG && (parentFieldTag & tag) !== 0)
                this.addTag(changeTree, tag);
              else
                this._openField(changeTree, parentIndex);
            }
            changes.set(changeTree.isArray ? childChangeTree : parentIndex, OPERATION.ADD);
          }
          if (revealed)
            this._introduce(changeTree);
        }
        /**
         * Queue what a full sync would send this view for `tree`, an ancestor
         * that a nested `add()` just revealed, and recurse into the children the
         * reveal hands visibility to. Only for trees encoded in an earlier tick:
         * their recorders no longer hold their state, and the client never got it.
         *
         * `tree` carries this view's bit already (plain `markVisible`: a child's
         * bit still means "the client holds it" while its parent introduces it).
         */
        _introduce(tree) {
          const isSchema = tree._isSchema;
          const filtered = tree.isFiltered;
          const isPrimitiveCollection = !isSchema && typeof tree.refTarget[$childType] === "string";
          if (!isSchema) {
            if (!filtered)
              return;
            if (!isPrimitiveCollection && !itemsShareVisibility(tree))
              return;
          }
          const refId = tree.ref[$refId];
          let changes = this.changes.get(refId);
          if (changes === void 0)
            this.changes.set(refId, changes = /* @__PURE__ */ new Map());
          const inherit = isSchema ? tree.encDescriptor.viewInheritFields : void 0;
          tree.forEachChild((child, index) => {
            if (!child.isFiltered || this.isVisible(child))
              return;
            if (child.isVisibilitySharedWithParent ? !grantsVisibility(tree, child) : inherit?.includes(index) !== true)
              return;
            this.markVisible(child);
            if (child.isNew)
              return;
            this._syncGatedEdges(child, true);
            this._introduce(child);
          });
          if (tree.isArray && !isPrimitiveCollection) {
            if (tree.refTarget.items.length > 0)
              changes.set(ARRAY_SNAPSHOT, OPERATION.ADD);
            return;
          }
          const { tags, filter } = tree.encDescriptor;
          tree.forEachLive((index) => {
            if (tags[index] === void 0 ? !filtered : filter !== void 0 && !filter(tree.ref, index, this))
              return;
            changes.set(index, OPERATION.ADD);
          });
        }
        /**
         * Keep `tree`'s entries in the per-item-gated collections holding it
         * (default-tag `@view()` maps and arrays) in step with its visibility, as
         * a full sync would: `bind` when this view starts seeing it, unbind when
         * it stops. A patch otherwise carries only entries attached this tick and
         * the path `addParentOf` walks. Collections whose items share visibility
         * sent theirs with the collection.
         */
        _syncGatedEdges(tree, bind) {
          if (!tree.isFiltered && tree.extraParents === void 0)
            return;
          this._syncGatedEdge(tree, tree.parent, tree.parentIndex, bind);
          for (let e = tree.extraParents; e !== void 0; e = e.next) {
            this._syncGatedEdge(tree, e.ref, e.index, bind);
          }
        }
        _syncGatedEdge(tree, parentRef, index, bind) {
          const parent = parentRef?.[$changes];
          if (parent === void 0 || parent._isSchema || !parent.isFiltered)
            return;
          if (parent.isStreamCollection || itemsShareVisibility(parent))
            return;
          if (parent.root !== tree.root || !isEdgeLive(tree, parent, index))
            return;
          if (!this.isChangeTreeVisible(parent))
            return;
          const key = parent.isArray ? tree : index;
          const refId = parent.ref[$refId];
          let changes = this.changes.get(refId);
          if (!bind && changes?.get(key) === OPERATION.ADD) {
            changes.delete(key);
            return;
          }
          if (changes === void 0)
            this.changes.set(refId, changes = /* @__PURE__ */ new Map());
          changes.set(key, bind ? OPERATION.ADD : OPERATION.DELETE);
        }
        /**
         * Walk `tree`'s parent chain to root and insert an empty entry into
         * `view.changes` for any ancestor not already present. Empty entries
         * are skipped by `encodeView` (`changes.size === 0` continue), so no
         * wire bytes are emitted — but the Map's insertion order now puts
         * each ancestor BEFORE the descendant entry that the caller is about
         * to write. Combined with `addParentOf`'s full-recursion walk on
         * `view.add`, this preserves the global invariant that
         * `view.changes` iteration order is topological.
         *
         * Iterative (not recursive) so the stack is bounded by tree depth
         * regardless of call patterns. Stops the walk as soon as it hits an
         * ancestor that's already in `view.changes` — at that point the
         * remainder of the chain is guaranteed to also be present (invariant
         * upheld by every prior caller).
         */
        _touchAncestorsOf(tree) {
          let cursor = tree.parent?.[$changes];
          if (cursor === void 0)
            return;
          const stack = [];
          while (cursor !== void 0) {
            if (cursor.hasFilteredFields) {
              const refId = cursor.ref[$refId];
              if (this.changes.has(refId))
                break;
              stack.push(cursor);
            }
            cursor = cursor.parent?.[$changes];
          }
          for (let i = stack.length - 1; i >= 0; i--) {
            this.changes.set(stack[i].ref[$refId], /* @__PURE__ */ new Map());
          }
        }
        remove(obj, tag = DEFAULT_VIEW_TAG, _isClear = false) {
          const changeTree = obj?.[$changes];
          if (!changeTree) {
            console.warn(`StateView#remove(): expected a Schema instance or collection, received ${describeArg(obj)}`);
            return this;
          }
          const parentTree = changeTree.parent?.[$changes];
          if (parentTree?.isStreamCollection) {
            this.unmarkVisible(changeTree);
            if (this.iterable && !_isClear) {
              spliceOne(this.items, this.items.indexOf(obj));
            }
            streamDequeueForView(changeTree.parent, this.id, changeTree.parent[$refId], changeTree.parentIndex, this.changes);
            this._recursiveDeleteVisibleChangeTree(changeTree);
            return this;
          }
          if (changeTree.isStreamCollection) {
            this.unmarkVisible(changeTree);
            if (this.iterable && !_isClear) {
              spliceOne(this.items, this.items.indexOf(obj));
            }
            const streamRef = changeTree.ref;
            const st = streamRef._stream;
            if (st !== void 0) {
              st.pendingByView.get(this.id)?.clear();
              const sent = st.sentByView.get(this.id);
              if (sent !== void 0 && sent.size > 0) {
                const streamRefId = streamRef[$refId];
                let changes2 = this.changes.get(streamRefId);
                if (changes2 === void 0) {
                  changes2 = /* @__PURE__ */ new Map();
                  this.changes.set(streamRefId, changes2);
                }
                for (const pos of sent)
                  changes2.set(pos, OPERATION.DELETE);
                sent.clear();
              }
            }
            return this;
          }
          const ref = changeTree.ref;
          const metadata = ref.constructor[Symbol.metadata];
          const refId = ref[$refId];
          this._touchAncestorsOf(changeTree);
          let changes = this.changes.get(refId);
          if (changes === void 0) {
            changes = /* @__PURE__ */ new Map();
            this.changes.set(refId, changes);
          }
          if (tag === DEFAULT_VIEW_TAG) {
            const wasVisible = this.isVisible(changeTree);
            this.unmarkVisible(changeTree);
            if (this.iterable && !_isClear)
              spliceOne(this.items, this.items.indexOf(obj));
            const parent = changeTree.parent;
            if (parent && !Metadata.isValidInstance(parent) && changeTree.isFiltered) {
              const key = parentTree.isArray ? changeTree : changeTree.parentIndex;
              const parentRefId = parent[$refId];
              let changes2 = this.changes.get(parentRefId);
              if (changes2 === void 0) {
                changes2 = /* @__PURE__ */ new Map();
                this.changes.set(parentRefId, changes2);
              } else if (changes2.get(key) === OPERATION.ADD) {
                this._dropPendingEntries(changeTree);
              }
              changes2.set(key, OPERATION.DELETE);
              this._recursiveDeleteVisibleChangeTree(changeTree);
            } else {
              metadata?.[$viewFieldIndexes]?.forEach((index) => this._removeViewField(changeTree, changes, index));
            }
            if (wasVisible && !(changeTree.isVisibilitySharedWithParent && this._parentGrantsVisibility(changeTree))) {
              this._syncGatedEdges(changeTree, false);
            }
            this.removeAllTagsOnTree(changeTree);
          } else {
            const byTag = metadata?.[$fieldIndexesByViewTag];
            if (byTag !== void 0) {
              for (let bits = tag; bits > 0; bits &= bits - 1) {
                byTag[bits & -bits]?.forEach((index) => this._removeViewField(changeTree, changes, index));
              }
            }
            this.removeTag(changeTree, tag);
          }
          return this;
        }
        has(obj) {
          return this.isVisible(obj[$changes]);
        }
        hasTag(ob, tag = DEFAULT_VIEW_TAG) {
          return this.hasTagOnTree(ob[$changes], tag);
        }
        subscribe(collection, priority) {
          const tree = collection?.[$changes];
          if (!tree) {
            console.warn(`StateView#subscribe(): expected a Schema collection, received ${describeArg(collection)}`);
            return this;
          }
          if (this._root === void 0 && tree.root !== void 0) {
            this._bindRoot(tree.root);
          }
          if (priority !== void 0) {
            if (!tree.isStreamCollection) {
              const kind = collection?.constructor?.name ?? "collection";
              const parent = tree.parent;
              if (parent === void 0) {
                console.warn(`StateView#subscribe(): \`priority\` ignored \u2014 this ${kind} is not attached to a state yet, so it cannot be identified as a stream. Subscribe after assigning it to the state.`);
              } else {
                const field = parent?.constructor?.[Symbol.metadata]?.[tree.parentIndex]?.name;
                const where = field ? `${parent.constructor.name}#${field}` : kind;
                console.warn(`StateView#subscribe(): \`priority\` ignored \u2014 ${where} is a ${kind}, not a streaming collection. Declare the field with .stream() (e.g. t.map(X).stream()) or use t.stream(X) to enable priority batching.`);
              }
            } else {
              const st = ensureStreamState(collection);
              if (priority === null) {
                st.priorityByView?.delete(this.id);
              } else {
                (st.priorityByView ?? (st.priorityByView = /* @__PURE__ */ new Map())).set(this.id, priority);
              }
            }
          }
          if (this.isSubscribed(tree))
            return this;
          const introduced = tree.parent !== void 0 && !this.isVisible(tree);
          if (introduced) {
            this.addParentOf(tree, DEFAULT_VIEW_TAG);
            this._add(collection, DEFAULT_VIEW_TAG, false, false);
          } else {
            this.markVisible(tree);
          }
          this._setSubscribed(tree);
          if (tree.isStreamCollection) {
            const streamable = collection;
            tree.forEachChild((_child, index) => {
              streamEnqueueForView(streamable, this.id, index);
            });
          } else if (!introduced) {
            tree.forEachChild((child) => {
              this.grantVisible(child);
            });
          }
          return this;
        }
        /**
         * End a persistent subscription. Queues DELETE for every already-sent
         * child and clears any pending. After this call, future content
         * changes on the collection no longer auto-flow to this view (though
         * direct `view.add(element)` calls still work for per-entity use).
         */
        unsubscribe(collection) {
          const tree = collection?.[$changes];
          if (!tree) {
            console.warn(`StateView#unsubscribe(): expected a Schema collection, received ${describeArg(collection)}`);
            return this;
          }
          if (!this.isSubscribed(tree))
            return this;
          this._clearSubscribed(tree);
          const collectionRefId = tree.ref[$refId];
          if (tree.isStreamCollection) {
            const st = collection._stream;
            if (st !== void 0) {
              st.pendingByView.get(this.id)?.clear();
              const sent = st.sentByView.get(this.id);
              if (sent !== void 0 && sent.size > 0) {
                let changes = this.changes.get(collectionRefId);
                if (changes === void 0) {
                  changes = /* @__PURE__ */ new Map();
                  this.changes.set(collectionRefId, changes);
                }
                for (const pos of sent)
                  changes.set(pos, OPERATION.DELETE);
                sent.clear();
              }
            }
          } else {
            const isArray = tree.isArray;
            let changes = this.changes.get(collectionRefId);
            tree.forEachChild((childTree, index) => {
              if (changes === void 0) {
                changes = /* @__PURE__ */ new Map();
                this.changes.set(collectionRefId, changes);
              }
              changes.set(isArray ? childTree : index, OPERATION.DELETE);
              this.unmarkVisible(childTree);
            });
          }
          this.unmarkVisible(tree);
          return this;
        }
        clear() {
          if (!this.iterable) {
            throw new Error("StateView#clear() is only available for iterable StateView's. Use StateView(iterable: true) constructor.");
          }
          for (let i = 0, l = this.items.length; i < l; i++) {
            this.remove(this.items[i], DEFAULT_VIEW_TAG, true);
          }
          this.items.length = 0;
        }
        isChangeTreeVisible(changeTree) {
          let isVisible = this.isVisible(changeTree);
          if (!isVisible && changeTree.isVisibilitySharedWithParent && this._parentGrantsVisibility(changeTree)) {
            isVisible = true;
            this.grantVisible(changeTree);
          }
          return isVisible;
        }
        /**
         * Does a parent that `tree` shares visibility with make it visible to
         * this view (see `grantsVisibility`)? `isChangeTreeVisible`'s fallback,
         * without memoizing the grant.
         */
        _parentGrantsVisibility(tree) {
          if (this.isVisible(tree.parent[$changes]))
            return true;
          for (let e = tree.extraParents; e !== void 0; e = e.next) {
            const parentTree = e.ref[$changes];
            if (grantsVisibility(parentTree, tree) && this.isVisible(parentTree))
              return true;
          }
          return false;
        }
        _recursiveDeleteVisibleChangeTree(changeTree) {
          changeTree.forEachChild((childChangeTree) => {
            this.unmarkVisible(childChangeTree);
            this._recursiveDeleteVisibleChangeTree(childChangeTree);
          });
        }
        /**
         * Drop the pending `view.changes` entries of `tree` and every descendant.
         * Called when a same-patch pending ADD is cancelled: the subtree's
         * introduction never reaches this client, so its entries would emit
         * refIds the decoder cannot resolve ("refId" not found).
         */
        _dropPendingEntries(tree) {
          this.changes.delete(tree.ref[$refId]);
          tree.forEachChild((child) => this._dropPendingEntries(child));
        }
        /**
         * Queue DELETE for a @view field on `changes` and hide the field
         * value's subtree from this view. When the field's ADD is still
         * pending (same-patch add + remove), the value's introduction never
         * ships — its pending subtree entries are dropped along with it.
         */
        _removeViewField(changeTree, changes, index) {
          const wasPendingAdd = changes.get(index) === OPERATION.ADD;
          changes.set(index, OPERATION.DELETE);
          const value = changeTree.ref[changeTree.encDescriptor.names[index]];
          const valueTree = value?.[$changes];
          if (valueTree) {
            this.unmarkVisible(valueTree);
            this._recursiveDeleteVisibleChangeTree(valueTree);
            if (wasPendingAdd) {
              this._dropPendingEntries(valueTree);
            }
          }
        }
      };
      _Encoder = class _Encoder {
        constructor(state, root) {
          __publicField(this, "sharedBuffer", new Uint8Array(_Encoder.BUFFER_SIZE));
          __publicField(this, "context");
          __publicField(this, "state");
          __publicField(this, "root");
          __publicField(this, "_encodeCtx", {
            self: void 0,
            buffer: void 0,
            it: void 0,
            changeTree: void 0,
            ref: void 0,
            encoder: void 0,
            filter: void 0,
            metadata: void 0,
            view: void 0,
            isEncodeAll: false,
            hasView: false,
            treeIsFiltered: false,
            isSchema: false,
            emitFiltered: false,
            filterBitmask: 0,
            tags: void 0,
            structSwitchEmitted: false,
            isRootTree: false,
            shouldEmitSwitch: false,
            gen: 0,
            walkParent: void 0,
            walkParentVisible: false,
            initialOffset: 0,
            rootChangeTree: void 0
          });
          /**
           * Monotonic counter bumped at the start of every `encodeFullSync`
           * call. The new value is copied to `ctx.gen` and stamped into every
           * tree the walk touches (`tree._fullSyncGen = ctx.gen`); subsequent
           * revisits of the same tree detect the equality and return early.
           */
          __publicField(this, "_fullSyncGen", 0);
          /**
           * End offset and type id of the last child Schema written without a
           * TYPE_ID — read by `encodeSchemaOperation`.
           *
           * Only `_encodeChannel` resets it. The other emitters (full sync,
           * `view.changes`, streams) may run on a stale value, which is safe as
           * long as they never emit DELETE_AND_ADD on a Schema field.
           * @internal
           */
          __publicField(this, "untypedRefEnd", -1);
          /** @internal */
          __publicField(this, "untypedRefTypeId", 0);
          this.context = TypeContext.cache(state.constructor);
          this.root = root ?? new Root(this.context);
          this.setState(state);
        }
        setState(state) {
          this.state = state;
          assertNoShadowedAccessor(state);
          this.state[$changes].setRoot(this.root);
        }
        encode(it = { offset: 0 }, view2, buffer2 = this.sharedBuffer, initialOffset = it.offset) {
          return this._encodeChannel(
            it,
            view2,
            buffer2,
            initialOffset,
            /* unreliable */
            false
          );
        }
        /**
         * Per-tick encode of the UNRELIABLE channel. Walks `root.unreliableChanges`
         * and emits each tree's `unreliableRecorder`. Safe to call at a different
         * cadence than `encode()` (e.g. 60Hz vs 20Hz) — the two channels are
         * fully independent.
         */
        encodeUnreliable(it = { offset: 0 }, view2, buffer2 = this.sharedBuffer, initialOffset = it.offset) {
          return this._encodeChannel(
            it,
            view2,
            buffer2,
            initialOffset,
            /* unreliable */
            true
          );
        }
        _encodeChannel(it, view2, buffer2, initialOffset, unreliable2) {
          if (this.root.pendingFilterRefresh.length > 0)
            drainFilterRefresh(this.root);
          this.untypedRefEnd = -1;
          const hasView = view2 !== void 0;
          const rootChangeTree = this.state[$changes];
          const ctx = this._encodeCtx;
          ctx.self = this;
          ctx.buffer = buffer2;
          ctx.it = it;
          ctx.view = view2;
          ctx.isEncodeAll = false;
          ctx.hasView = hasView;
          ctx.emitFiltered = hasView;
          const queue = unreliable2 ? this.root.unreliableChanges : this.root.changes;
          let current = queue;
          while (current = current.next) {
            const changeTree = current.changeTree;
            if (hasView && !view2.isChangeTreeVisible(changeTree)) {
              continue;
            }
            const recorder = unreliable2 ? changeTree.unreliableRecorder : changeTree;
            if (!recorder || !recorder.has()) {
              continue;
            }
            const desc = changeTree.encDescriptor;
            ctx.changeTree = changeTree;
            ctx.ref = changeTree.ref;
            ctx.encoder = desc.encoder;
            ctx.filter = desc.filter;
            ctx.metadata = desc.metadata;
            ctx.treeIsFiltered = changeTree.isFiltered;
            ctx.isSchema = desc.isSchema;
            ctx.filterBitmask = desc.filterBitmask;
            ctx.tags = desc.tags;
            ctx.structSwitchEmitted = false;
            ctx.isRootTree = changeTree === rootChangeTree;
            ctx.shouldEmitSwitch = hasView || it.offset > initialOffset || !ctx.isRootTree;
            recorder.forEachWithCtx(ctx, encodeChangeCb);
          }
          if (!unreliable2 && !hasView && this._isStreamBroadcastMode) {
            this._emitStreamBroadcast(buffer2, it);
          }
          if (it.offset > buffer2.byteLength) {
            buffer2 = this._resizeBuffer(buffer2, it.offset);
            it.offset = initialOffset;
            return this._encodeChannel(it, view2, buffer2, initialOffset, unreliable2);
          }
          return buffer2.subarray(0, it.offset);
        }
        /**
         * Structural DFS walker for full-sync (encodeAll / encodeAllView).
         * Visits each ChangeTree in DFS preorder starting from the state root,
         * emitting ADD operations for every currently-populated index via
         * {@link ChangeTree.forEachLive}.
         */
        encodeFullSync(it, buffer2, emitFiltered, view2, initialOffset = it.offset) {
          if (this.root.pendingFilterRefresh.length > 0)
            drainFilterRefresh(this.root);
          const hasView = view2 !== void 0;
          const rootChangeTree = this.state[$changes];
          const ctx = this._encodeCtx;
          ctx.self = this;
          ctx.buffer = buffer2;
          ctx.it = it;
          ctx.view = view2;
          ctx.isEncodeAll = true;
          ctx.hasView = hasView;
          ctx.emitFiltered = emitFiltered;
          ctx.gen = ++this._fullSyncGen;
          ctx.initialOffset = initialOffset;
          ctx.rootChangeTree = rootChangeTree;
          _fullSyncWalk(ctx, rootChangeTree);
          if (it.offset > buffer2.byteLength) {
            buffer2 = this._resizeBuffer(buffer2, it.offset);
            it.offset = initialOffset;
            return this.encodeFullSync(it, buffer2, emitFiltered, view2, initialOffset);
          }
          return buffer2.subarray(0, it.offset);
        }
        _resizeBuffer(buffer2, usedOffset) {
          const newSize = Math.ceil(usedOffset / _Encoder.BUFFER_SIZE) * _Encoder.BUFFER_SIZE;
          console.warn(`@colyseus/schema buffer overflow. Encoded state is higher than default BUFFER_SIZE. Use the following to increase default BUFFER_SIZE:

    import { Encoder } from "@colyseus/schema";
    Encoder.BUFFER_SIZE = ${Math.round(newSize / 1024)} * 1024; // ${Math.round(newSize / 1024)} KB
`);
          const newBuffer = new Uint8Array(newSize);
          newBuffer.set(buffer2);
          if (buffer2 === this.sharedBuffer) {
            this.sharedBuffer = newBuffer;
          }
          return newBuffer;
        }
        encodeAll(it = { offset: 0 }, buffer2 = this.sharedBuffer) {
          return this.encodeFullSync(
            it,
            buffer2,
            /* emitFiltered */
            false
          );
        }
        encodeAllView(view2, sharedOffset, it, bytes = this.sharedBuffer) {
          const viewOffset = it.offset;
          bytes = this.encodeFullSync(
            it,
            bytes,
            /* emitFiltered */
            true,
            view2,
            viewOffset
          );
          return concatBytes(bytes.subarray(0, sharedOffset), bytes.subarray(viewOffset, it.offset));
        }
        /** Grow `buffer` to keep BUFFER_SIZE free bytes past `offset`, preserving `[0, offset)`. */
        ensureCapacity(buffer2, offset) {
          if (offset + _Encoder.BUFFER_SIZE <= buffer2.byteLength) {
            return buffer2;
          }
          const size = Math.ceil((offset + _Encoder.BUFFER_SIZE) / _Encoder.BUFFER_SIZE) * _Encoder.BUFFER_SIZE;
          const grown = new Uint8Array(size);
          grown.set(buffer2.subarray(0, offset));
          if (buffer2 === this.sharedBuffer) {
            this.sharedBuffer = grown;
          }
          return grown;
        }
        encodeView(view2, sharedOffset, it, bytes = this.sharedBuffer) {
          const viewOffset = it.offset;
          this._emitStreamPriority(view2);
          for (const refId of view2.changes.keys()) {
            const changes = view2.changes.get(refId);
            const changeTree = this.root.changeTrees[refId];
            if (changeTree === void 0) {
              view2.changes.delete(refId);
              continue;
            }
            if (changes.size === 0) {
              continue;
            }
            const desc = changeTree.encDescriptor;
            const encoder = desc.encoder;
            const metadata = desc.metadata;
            const ref = changeTree.ref;
            const refTarget = changeTree.refTarget;
            bytes = this.ensureCapacity(bytes, it.offset);
            bytes[it.offset++] = SWITCH_TO_STRUCTURE & 255;
            encode.number(bytes, ref[$refId], it);
            for (const [key, op] of changes) {
              let index;
              if (key === ARRAY_SNAPSHOT) {
                const tmpItems = refTarget.tmpItems;
                const deletedIndexes = refTarget.deletedIndexes;
                for (let slot = 0; slot < tmpItems.length; slot++) {
                  if (tmpItems[slot] === void 0 || deletedIndexes[slot] === true) {
                    continue;
                  }
                  encoder(this, bytes, changeTree, slot, OPERATION.ADD, it, false, true, metadata);
                }
                continue;
              }
              if (typeof key === "number") {
                index = key;
              } else {
                const resolved = key.indexInParent(ref);
                if (resolved === void 0) {
                  continue;
                }
                index = resolved;
                if (op === OPERATION.ADD && changeTree.getChange(index) === OPERATION.DELETE) {
                  view2.changes.delete(key.ref[$refId]);
                  continue;
                }
              }
              const value = refTarget[$getByIndex](index);
              const operation = value != null && op || OPERATION.DELETE;
              encoder(this, bytes, changeTree, index, operation, it, false, true, metadata);
            }
          }
          view2.changes.clear();
          bytes = this.encode(it, view2, bytes);
          return concatBytes(bytes.subarray(0, sharedOffset), bytes.subarray(viewOffset, it.offset));
        }
        /**
         * Per-view unreliable encode. Walks `root.unreliableChanges` and emits
         * only filtered fields visible to this view. Unlike `encodeView`, this
         * doesn't emit `view.changes` entries — those are used only for
         * reliable view bootstrap (membership ADDs) and are consumed by
         * `encodeView` on the reliable channel.
         */
        encodeUnreliableView(view2, sharedOffset, it, bytes = this.sharedBuffer) {
          const viewOffset = it.offset;
          bytes = this.encodeUnreliable(it, view2, bytes, viewOffset);
          return concatBytes(bytes.subarray(0, sharedOffset), bytes.subarray(viewOffset, it.offset));
        }
        /**
         * Broadcast-mode counterpart to `_emitStreamPriority`. Runs when NO
         * StateViews are registered — streams fall back to broadcast mode
         * where up to `maxPerTick` pending ADDs per stream emit to ALL clients
         * each shared tick. DELETEs always flush (no cap).
         *
         * Emits directly to the shared-encode buffer: stream & element trees
         * are `isFiltered=true` so the main loop would otherwise skip them.
         * Runs AFTER the main loop so state / parent refs are already encoded
         * — stream ADD ops reference element refIds, which must be decodable.
         */
        _emitStreamBroadcast(buffer2, it) {
          const streams = this.root.streamTrees;
          for (const stream of streams) {
            const s = stream;
            const tree = s[$changes];
            const streamRefId = s[$refId];
            if (streamRefId === void 0)
              continue;
            const st = s._stream;
            const deletes = st.broadcastDeletes;
            const pending = st.broadcastPending;
            const sent = st.sentBroadcast;
            const hasDeletes = deletes.size > 0;
            const hasAdds = pending.size > 0;
            const desc = tree.encDescriptor;
            const streamEncoder = desc.encoder;
            const streamMetadata = desc.metadata;
            if (hasDeletes || hasAdds) {
              buffer2[it.offset++] = SWITCH_TO_STRUCTURE & 255;
              encode.number(buffer2, streamRefId, it);
              if (hasDeletes) {
                for (const pos of deletes) {
                  streamEncoder(this, buffer2, tree, pos, OPERATION.DELETE, it, false, false, streamMetadata);
                }
                deletes.clear();
              }
              const max = st.maxPerTick;
              const emittedElements = [];
              let count = 0;
              const toDelete = [];
              for (const pos of pending) {
                if (count >= max)
                  break;
                const element = s[$getByIndex](pos);
                if (element === void 0) {
                  toDelete.push(pos);
                  continue;
                }
                streamEncoder(this, buffer2, tree, pos, OPERATION.ADD, it, false, false, streamMetadata);
                sent.add(pos);
                emittedElements.push(element);
                toDelete.push(pos);
                count++;
              }
              for (const pos of toDelete)
                pending.delete(pos);
              for (const element of emittedElements) {
                const elTree = element[$changes];
                if (elTree === void 0)
                  continue;
                const elRefId = element[$refId];
                if (elRefId === void 0)
                  continue;
                buffer2[it.offset++] = SWITCH_TO_STRUCTURE & 255;
                encode.number(buffer2, elRefId, it);
                const elDesc = elTree.encDescriptor;
                const elEncoder = elDesc.encoder;
                const elMetadata = elDesc.metadata;
                elTree.forEachLive((idx) => {
                  if (Metadata.hasUnreliableAtIndex(elMetadata, idx))
                    return;
                  elEncoder(this, buffer2, elTree, idx, OPERATION.ADD, it, false, false, elMetadata);
                });
              }
            }
            for (const pos of sent) {
              const element = s[$getByIndex](pos);
              if (element === void 0)
                continue;
              const elTree = element[$changes];
              if (elTree === void 0 || !elTree.has())
                continue;
              const elRefId = element[$refId];
              if (elRefId === void 0)
                continue;
              buffer2[it.offset++] = SWITCH_TO_STRUCTURE & 255;
              encode.number(buffer2, elRefId, it);
              const elDesc = elTree.encDescriptor;
              const elEncoder = elDesc.encoder;
              const elMetadata = elDesc.metadata;
              elTree.forEach((idx, op) => {
                if (idx < 0)
                  return;
                if (Metadata.hasUnreliableAtIndex(elMetadata, idx))
                  return;
                elEncoder(this, buffer2, elTree, idx, op, it, false, false, elMetadata);
              });
            }
          }
        }
        /**
         * Walk every registered stream, pick up to `maxPerTick` positions from
         * this view's pending backlog (priority-sorted when the view supplies a
         * `streamPriority` callback), and hand each element to `view.add()`.
         * `view.add()` seeds `view.changes` so the subsequent drain emits both
         * the stream-link (position → refId) and the element's field data.
         *
         * Designed to run at the very top of `encodeView`, BEFORE the
         * view.changes drain loop.
         */
        _emitStreamPriority(view2) {
          const streams = this.root.streamTrees;
          if (streams.size === 0)
            return;
          const viewId = view2.id;
          for (const stream of streams) {
            const s = stream;
            const st = s._stream;
            const pending = st.pendingByView.get(viewId);
            if (pending === void 0 || pending.size === 0)
              continue;
            const perView = st.priorityByView?.get(viewId);
            const usePerView = perView !== void 0;
            const priority = st.priority;
            const max = st.maxPerTick;
            const positions = [];
            const stale = [];
            if (usePerView || priority !== void 0) {
              const bestPos = [];
              const bestScore = [];
              let filled = 0;
              for (const pos of pending) {
                const element = s[$getByIndex](pos);
                if (element === void 0) {
                  stale.push(pos);
                  continue;
                }
                const score = usePerView ? perView(element) : priority(view2, element);
                if (filled < max) {
                  let j = filled++;
                  while (j > 0 && bestScore[j - 1] < score) {
                    bestScore[j] = bestScore[j - 1];
                    bestPos[j] = bestPos[j - 1];
                    j--;
                  }
                  bestScore[j] = score;
                  bestPos[j] = pos;
                } else if (score > bestScore[max - 1]) {
                  let j = max - 1;
                  while (j > 0 && bestScore[j - 1] < score) {
                    bestScore[j] = bestScore[j - 1];
                    bestPos[j] = bestPos[j - 1];
                    j--;
                  }
                  bestScore[j] = score;
                  bestPos[j] = pos;
                }
              }
              for (let i = 0; i < filled; i++)
                positions.push(bestPos[i]);
            } else {
              for (const pos of pending) {
                if (positions.length >= max)
                  break;
                positions.push(pos);
              }
            }
            for (const pos of stale)
              pending.delete(pos);
            const count = positions.length;
            let sent = st.sentByView.get(viewId);
            if (sent === void 0) {
              sent = /* @__PURE__ */ new Set();
              st.sentByView.set(viewId, sent);
            }
            for (let i = 0; i < count; i++) {
              const pos = positions[i];
              const element = s[$getByIndex](pos);
              if (element === void 0) {
                pending.delete(pos);
                continue;
              }
              view2._addImmediate(element);
              const elTree = element[$changes];
              if (elTree !== void 0) {
                const elRefId = element[$refId];
                let elChanges = view2.changes.get(elRefId);
                if (elChanges === void 0) {
                  elChanges = /* @__PURE__ */ new Map();
                  view2.changes.set(elRefId, elChanges);
                }
                const elMetadata = elTree.metadata;
                elTree.forEachLive((index) => {
                  if (Metadata.hasUnreliableAtIndex(elMetadata, index))
                    return;
                  elChanges.set(index, OPERATION.ADD);
                });
              }
              pending.delete(pos);
              sent.add(pos);
            }
          }
        }
        discardChanges() {
          const list = this.root.changes;
          let current = list.next;
          const root = this.root;
          while (current) {
            const next = current.next;
            current.changeTree.endEncode();
            root.releaseNode(current);
            current = next;
          }
          list.next = void 0;
          list.tail = void 0;
        }
        discardUnreliableChanges() {
          const list = this.root.unreliableChanges;
          let current = list.next;
          const root = this.root;
          while (current) {
            const next = current.next;
            current.changeTree.endEncodeUnreliable();
            root.releaseNode(current);
            current = next;
          }
          list.next = void 0;
          list.tail = void 0;
        }
        tryEncodeTypeId(bytes, baseType, targetType, it) {
          const baseTypeId = this.context.getTypeId(baseType);
          const targetTypeId = this.context.getTypeId(targetType);
          if (targetTypeId === void 0) {
            console.warn(`@colyseus/schema WARNING: Class "${targetType.name}" is not registered on TypeRegistry - Please either tag the class with @entity or define a @type() field.`);
            return;
          }
          if (baseTypeId !== targetTypeId) {
            bytes[it.offset++] = TYPE_ID & 255;
            encode.number(bytes, targetTypeId, it);
          } else {
            this.untypedRefEnd = it.offset;
            this.untypedRefTypeId = targetTypeId;
          }
        }
        /**
         * True when the next `encode()` / `encodeView()` has something to send,
         * including a stream backlog still draining under `maxPerTick` while
         * the rest of the state is idle.
         */
        get hasChanges() {
          return this.root.changes.next !== void 0 || this._hasStreamBacklog();
        }
        // No StateView registered: streams drain through the shared encode().
        get _isStreamBroadcastMode() {
          return this.root.activeViews.size === 0 && this.root.streamTrees.size > 0;
        }
        _hasStreamBacklog() {
          const root = this.root;
          if (root.streamTrees.size === 0)
            return false;
          const broadcast = root.activeViews.size === 0;
          for (const stream of root.streamTrees) {
            if (broadcast ? streamHasBroadcastBacklog(stream) : streamHasViewBacklog(stream, root))
              return true;
          }
          return false;
        }
        get hasUnreliableChanges() {
          return this.root.unreliableChanges.next !== void 0;
        }
      };
      /**
       * Per-encoder shared output buffer size. The encoder auto-grows on
       * overflow and logs a one-time warning suggesting a higher value, so
       * the default just needs to comfortably cover typical room state.
       *
       * Sized to fit ~100 items in a `MapSchema<{x,y,z}>` keyed by
       * `nanoid(9)` (~4.5 KB worst-case full encode, float64-heavy) with
       * ~3-4× headroom for surrounding state (player list, world refs,
       * etc.). Raise per app via `Encoder.BUFFER_SIZE = N * 1024` before
       * constructing any Encoder.
       */
      __publicField(_Encoder, "BUFFER_SIZE", 16 * 1024);
      Encoder = _Encoder;
      DecodingWarning = class extends Error {
        constructor(message) {
          super(message);
          this.name = "DecodingWarning";
        }
      };
      $refIdDescriptor = { value: 0, enumerable: false, writable: true };
      ReferenceTracker = class {
        constructor() {
          //
          // Relation of refId => Schema structure
          // For direct access of structures during decoding time.
          //
          __publicField(this, "refs", /* @__PURE__ */ new Map());
          __publicField(this, "refCount", {});
          __publicField(this, "deletedRefs", /* @__PURE__ */ new Set());
          __publicField(this, "callbacks", {});
          __publicField(this, "nextUniqueId", 0);
        }
        getNextUniqueId() {
          return this.nextUniqueId++;
        }
        // for decoding
        addRef(refId, ref, incrementCount = true) {
          this.refs.set(refId, ref);
          if (ref[$refId] === void 0) {
            $refIdDescriptor.value = refId;
            Object.defineProperty(ref, $refId, $refIdDescriptor);
          } else if (ref[$refId] !== refId) {
            ref[$refId] = refId;
          }
          if (incrementCount) {
            this.refCount[refId] = (this.refCount[refId] || 0) + 1;
          }
          if (this.deletedRefs.has(refId)) {
            this.deletedRefs.delete(refId);
          }
        }
        // for decoding
        removeRef(refId) {
          const refCount = this.refCount[refId];
          if (refCount === void 0) {
            try {
              throw new DecodingWarning("trying to remove refId that doesn't exist: " + refId);
            } catch (e) {
              console.warn(e);
            }
            return;
          }
          if (refCount === 0) {
            try {
              const ref = this.refs.get(refId);
              throw new DecodingWarning(`trying to remove refId '${refId}' with 0 refCount (${ref.constructor.name}: ${JSON.stringify(ref)})`);
            } catch (e) {
              console.warn(e);
            }
            return;
          }
          if ((this.refCount[refId] = refCount - 1) <= 0) {
            this.deletedRefs.add(refId);
          }
        }
        clearRefs() {
          this.refs.clear();
          this.deletedRefs.clear();
          this.callbacks = {};
          this.refCount = {};
        }
        // for decoding
        garbageCollectDeletedRefs() {
          this.deletedRefs.forEach((refId) => {
            if (this.refCount[refId] > 0) {
              return;
            }
            const ref = this.refs.get(refId);
            const metadata = ref.constructor[Symbol.metadata];
            if (metadata != null) {
              for (const index in metadata) {
                const field = metadata[index].name;
                const child = ref[field];
                if (typeof child === "object" && child) {
                  const childRefId = child[$refId];
                  if (childRefId !== void 0 && !this.deletedRefs.has(childRefId)) {
                    this.removeRef(childRefId);
                  }
                }
              }
            } else {
              if (typeof ref[$childType] === "function") {
                Array.from(ref.values()).forEach((child) => {
                  const childRefId = child[$refId];
                  if (childRefId !== void 0 && !this.deletedRefs.has(childRefId)) {
                    this.removeRef(childRefId);
                  }
                });
              }
            }
            this.refs.delete(refId);
            delete this.refCount[refId];
            delete this.callbacks[refId];
          });
          this.deletedRefs.clear();
        }
        addCallback(refId, fieldOrOperation, callback) {
          if (refId === void 0) {
            const name = typeof fieldOrOperation === "number" ? OPERATION[fieldOrOperation] : fieldOrOperation;
            throw new Error(`Can't addCallback on '${name}' (refId is undefined)`);
          }
          if (!this.callbacks[refId]) {
            this.callbacks[refId] = {};
          }
          if (!this.callbacks[refId][fieldOrOperation]) {
            this.callbacks[refId][fieldOrOperation] = [];
          }
          this.callbacks[refId][fieldOrOperation].push(callback);
          return () => this.removeCallback(refId, fieldOrOperation, callback);
        }
        removeCallback(refId, field, callback) {
          const index = this.callbacks?.[refId]?.[field]?.indexOf(callback);
          if (index !== void 0 && index !== -1) {
            spliceOne(this.callbacks[refId][field], index);
          }
        }
      };
      Decoder = class {
        constructor(root, context) {
          __publicField(this, "context");
          __publicField(this, "state");
          __publicField(this, "root");
          __publicField(this, "currentRefId", 0);
          __publicField(this, "triggerChanges");
          /**
           * @internal Non-null only while a `decodeResync()` walk is in progress:
           * collection refId → entry identities the payload visited (map string
           * keys; array/set/collection/stream indexes). Written by the collection
           * DecodeOperation functions, read by the post-decode sweep.
           */
          __publicField(this, "resyncVisited", null);
          /**
           * @internal Set when a structure had to be skipped during a resync
           * decode — visited data is incomplete, so the sweep must not delete.
           */
          __publicField(this, "resyncDamaged", false);
          /**
           * @internal Throw on malformed input (unknown refId, undefined field) instead of
           * logging and skipping it. Set by `InputDecoder`, which decodes untrusted
           * client bytes on the server, where a log line per bad op is free for a
           * client to trigger.
           */
          __publicField(this, "strict", false);
          this.setState(root);
          this.context = context || new TypeContext(root.constructor);
        }
        setState(root) {
          this.state = root;
          this.root = new ReferenceTracker();
          this.root.addRef(0, root);
        }
        decode(bytes, it = { offset: 0 }, ref = this.state) {
          const allChanges = this.triggerChanges !== void 0 ? [] : null;
          const $root = this.root;
          const totalBytes = bytes.byteLength;
          let decoder2 = ref["constructor"][$decoder];
          this.currentRefId = 0;
          while (it.offset < totalBytes) {
            if (bytes[it.offset] == SWITCH_TO_STRUCTURE) {
              it.offset++;
              ref[$onDecodeEnd]?.();
              const nextRefId = decode.number(bytes, it);
              const nextRef = $root.refs.get(nextRefId);
              if (!nextRef) {
                if (this.strict) {
                  throw new Error(`"refId" not found: ${nextRefId}`);
                }
                console.error(`"refId" not found: ${nextRefId}`, { previousRef: ref, previousRefId: this.currentRefId });
                console.warn("Please report this issue to the developers.");
                this.skipCurrentStructure(bytes, it, totalBytes);
              } else {
                ref = nextRef;
                decoder2 = ref.constructor[$decoder];
                this.currentRefId = nextRefId;
              }
              continue;
            }
            const result = decoder2(this, bytes, it, ref, allChanges);
            if (result === DEFINITION_MISMATCH) {
              console.warn("@colyseus/schema: definition mismatch");
              this.skipCurrentStructure(bytes, it, totalBytes);
              continue;
            }
          }
          ref[$onDecodeEnd]?.();
          if (this.resyncVisited !== null) {
            resyncSweep(this, allChanges);
          }
          if (allChanges !== null)
            this.triggerChanges?.(allChanges);
          $root.garbageCollectDeletedRefs();
          return allChanges;
        }
        /**
         * Full-snapshot reconciliation ("resync") decode.
         *
         * Behaves exactly like {@link decode}, plus: every collection entry the
         * payload does NOT mention is removed through the regular DELETE path —
         * `onRemove` callbacks fire with the real previous value and released
         * refs are garbage-collected. Use it to apply a rejoin/reconnect full
         * state over an existing decoded tree: DELETEs that happened while the
         * client was off the wire are reconciled as if they had been received,
         * while surviving entries keep their instance identity and callbacks.
         *
         * ONLY valid for full-snapshot payloads (`encodeAll` / `encodeAllView`
         * output). Calling it on an incremental patch would prune everything
         * the patch doesn't touch.
         */
        decodeResync(bytes, it = { offset: 0 }) {
          this.resyncVisited = /* @__PURE__ */ new Map();
          this.resyncDamaged = false;
          try {
            return this.decode(bytes, it);
          } finally {
            this.resyncVisited = null;
          }
        }
        skipCurrentStructure(bytes, it, totalBytes) {
          if (this.resyncVisited !== null) {
            this.resyncDamaged = true;
          }
          const nextIterator = { offset: it.offset };
          while (it.offset < totalBytes) {
            if (bytes[it.offset] === SWITCH_TO_STRUCTURE) {
              nextIterator.offset = it.offset + 1;
              if (this.root.refs.has(decode.number(bytes, nextIterator))) {
                break;
              }
            }
            it.offset++;
          }
        }
        getInstanceType(bytes, it, defaultType) {
          let type2;
          if (bytes[it.offset] === TYPE_ID) {
            it.offset++;
            const type_id = decode.number(bytes, it);
            type2 = this.context.get(type_id);
          }
          return type2 || defaultType;
        }
        createInstanceOfType(type2) {
          return type2.initializeForDecoder();
        }
        removeChildRefs(ref, allChanges) {
          const needRemoveRef = typeof ref[$childType] !== "string";
          const refId = ref[$refId];
          ref.forEach((value, key) => {
            allChanges?.push({
              ref,
              refId,
              op: OPERATION.DELETE,
              field: key,
              value: void 0,
              previousValue: value
            });
            if (needRemoveRef) {
              this.root.removeRef(value[$refId]);
            }
          });
        }
      };
      QuantizedDescriptor = schema({
        min: t.float64(),
        max: t.float64(),
        bits: t.uint8(),
        mode: t.uint8()
        // 0 = clamp, 1 = wrap
      }, "QuantizedDescriptor");
      ReflectionField = schema({
        name: t.string(),
        type: t.string(),
        referencedType: t.number(),
        /** Primitive child of a collection (`array`/`map`/... of "string" etc.) —
         *  its own slot, replacing the legacy `"array:string"` colon packing. */
        childPrimitive: t.string(),
        /** Set only on `t.quantized()` fields (`.optional()` — no auto-instantiated
         *  default; its absence is the "not quantized" signal on decode). */
        quantized: t.ref(QuantizedDescriptor).optional()
      }, "ReflectionField");
      ReflectionType = schema({
        id: t.number(),
        extendsId: t.number(),
        fields: t.array(ReflectionField)
      }, "ReflectionType");
      Reflection = schema({
        types: t.array(ReflectionType),
        rootType: t.number()
      }, "Reflection");
      Reflection.encode = function(encoder, it = { offset: 0 }) {
        const context = encoder.context;
        const reflection = new Reflection();
        const reflectionEncoder = new Encoder(reflection);
        const rootType = context.schemas.get(encoder.state.constructor);
        if (rootType > 0) {
          reflection.rootType = rootType;
        }
        const includedTypeIds = /* @__PURE__ */ new Set();
        const pendingReflectionTypes = {};
        const addType = (type2) => {
          if (type2.extendsId === void 0 || includedTypeIds.has(type2.extendsId)) {
            includedTypeIds.add(type2.id);
            reflection.types.push(type2);
            const deps = pendingReflectionTypes[type2.id];
            if (deps !== void 0) {
              delete pendingReflectionTypes[type2.id];
              deps.forEach((childType) => addType(childType));
            }
          } else {
            if (pendingReflectionTypes[type2.extendsId] === void 0) {
              pendingReflectionTypes[type2.extendsId] = [];
            }
            pendingReflectionTypes[type2.extendsId].push(type2);
          }
        };
        context.schemas.forEach((typeid, klass) => {
          const type2 = new ReflectionType();
          type2.id = Number(typeid);
          const inheritFrom = Object.getPrototypeOf(klass);
          if (inheritFrom !== Schema) {
            type2.extendsId = context.schemas.get(inheritFrom);
          }
          const metadata = klass[Symbol.metadata];
          if (metadata !== inheritFrom[Symbol.metadata]) {
            const numFields = metadata[$numFields] ?? -1;
            for (let index = 0; index <= numFields; index++) {
              const field = metadata[index];
              if (field === void 0) {
                continue;
              }
              const fieldName = field.name;
              if (!Object.prototype.hasOwnProperty.call(metadata, fieldName)) {
                continue;
              }
              const reflectionField = new ReflectionField();
              reflectionField.name = fieldName;
              let fieldType;
              if (typeof field.type === "string") {
                fieldType = field.type;
              } else if (isQuantizedType(field.type)) {
                const d = field.type.quantized;
                fieldType = "quantized";
                const desc = new QuantizedDescriptor();
                desc.min = d.min;
                desc.max = d.max;
                desc.bits = d.bits;
                desc.mode = d.wrap ? 1 : 0;
                reflectionField.quantized = desc;
              } else {
                let childTypeSchema;
                if (Schema.is(field.type)) {
                  fieldType = "ref";
                  childTypeSchema = field.type;
                } else {
                  fieldType = Object.keys(field.type)[0];
                  if (typeof field.type[fieldType] === "string") {
                    reflectionField.childPrimitive = field.type[fieldType];
                  } else {
                    childTypeSchema = field.type[fieldType];
                  }
                }
                reflectionField.referencedType = childTypeSchema ? context.getTypeId(childTypeSchema) : -1;
              }
              reflectionField.type = fieldType;
              type2.fields.push(reflectionField);
            }
          }
          addType(type2);
        });
        for (const typeid in pendingReflectionTypes) {
          pendingReflectionTypes[typeid].forEach((type2) => reflection.types.push(type2));
        }
        const buf = reflectionEncoder.encodeAll(it);
        return buf.slice(0, it.offset);
      };
      Reflection.decode = function(bytes, it) {
        const reflection = new Reflection();
        const reflectionDecoder = new Decoder(reflection);
        reflectionDecoder.decode(bytes, it);
        const typeContext = new TypeContext();
        reflection.types.forEach((reflectionType) => {
          const parentClass = typeContext.get(reflectionType.extendsId) ?? Schema;
          const schema2 = class _ extends parentClass {
          };
          TypeContext.register(schema2);
          typeContext.add(schema2, reflectionType.id);
        }, {});
        const addFields = (metadata, reflectionType, parentFieldIndex) => {
          reflectionType.fields.forEach((field, i) => {
            const fieldIndex = parentFieldIndex + i;
            if (field.quantized !== void 0) {
              const q = field.quantized;
              Metadata.addField(metadata, fieldIndex, field.name, {
                quantized: resolveQuantize({ min: q.min, max: q.max, bits: q.bits, mode: q.mode === 1 ? "wrap" : "clamp" })
              });
            } else if (field.referencedType !== void 0) {
              const fieldType = field.type;
              const refType = typeContext.get(field.referencedType) ?? field.childPrimitive;
              if (fieldType === "ref") {
                Metadata.addField(metadata, fieldIndex, field.name, refType);
              } else {
                Metadata.addField(metadata, fieldIndex, field.name, { [fieldType]: refType });
              }
            } else {
              Metadata.addField(metadata, fieldIndex, field.name, field.type);
            }
          });
        };
        reflection.types.forEach((reflectionType) => {
          const schema2 = typeContext.get(reflectionType.id);
          const metadata = Metadata.initialize(schema2);
          const inheritedTypes = [];
          let parentType = reflectionType;
          do {
            inheritedTypes.push(parentType);
            parentType = reflection.types.find((t2) => t2.id === parentType.extendsId);
          } while (parentType);
          let parentFieldIndex = 0;
          inheritedTypes.reverse().forEach((reflectionType2) => {
            addFields(metadata, reflectionType2, parentFieldIndex);
            parentFieldIndex += reflectionType2.fields.length;
          });
        });
        const state = new (typeContext.get(reflection.rootType || 0))();
        return new Decoder(state, typeContext);
      };
      Reflection.makeEncodable = function(ctor) {
        const metadata = ctor[Symbol.metadata];
        if (!metadata)
          return ctor;
        const numFields = metadata[$numFields];
        if (numFields === void 0)
          return ctor;
        for (let i = 0; i <= numFields; i++) {
          const field = metadata[i];
          if (!field)
            continue;
          Metadata.defineField(ctor, metadata, i, field.name, field.type);
        }
        if (Object.prototype.hasOwnProperty.call(ctor, $encodeDescriptor)) {
          delete ctor[$encodeDescriptor];
        }
        return ctor;
      };
      StateCallbackStrategy = class {
        constructor(decoder2) {
          __publicField(this, "decoder");
          __publicField(this, "uniqueRefIds", /* @__PURE__ */ new Set());
          __publicField(this, "isTriggering", false);
          this.decoder = decoder2;
          this.decoder.triggerChanges = this.triggerChanges.bind(this);
        }
        get callbacks() {
          return this.decoder.root.callbacks;
        }
        get state() {
          return this.decoder.state;
        }
        addCallback(refId, operationOrProperty, handler) {
          const $root = this.decoder.root;
          return $root.addCallback(refId, operationOrProperty, handler);
        }
        addCallbackOrWaitCollectionAvailable(instance, propertyName, operation, handler, immediate = true) {
          let removeHandler = () => {
          };
          const removeOnAdd = () => removeHandler();
          const collection = instance[propertyName];
          if (!collection || collection[$refId] === void 0) {
            let removePropertyCallback;
            removePropertyCallback = this.addCallback(instance[$refId], propertyName, (value, _) => {
              if (value !== null && value !== void 0) {
                removePropertyCallback();
                removeHandler = this.addCallback(value[$refId], operation, handler);
              }
            });
            removeHandler = removePropertyCallback;
            return removeOnAdd;
          } else {
            immediate = immediate && this.isTriggering === false;
            if (operation === OPERATION.ADD && immediate) {
              collection.forEach((value, key) => {
                handler(value, key);
              });
            }
            return this.addCallback(collection[$refId], operation, handler);
          }
        }
        listen(...args) {
          if (typeof args[0] === "string") {
            return this.listenInstance(this.state, args[0], args[1], args[2]);
          } else {
            return this.listenInstance(args[0], args[1], args[2], args[3]);
          }
        }
        listenInstance(instance, propertyName, handler, immediate = true) {
          immediate = immediate && this.isTriggering === false;
          const currentValue = instance[propertyName];
          if (immediate && currentValue !== null && currentValue !== void 0) {
            handler(currentValue, void 0);
          }
          return this.addCallback(instance[$refId], propertyName, handler);
        }
        onChange(...args) {
          if (args.length === 2 && typeof args[0] !== "string") {
            const instance = args[0];
            const handler = args[1];
            return this.addCallback(instance[$refId], OPERATION.REPLACE, handler);
          }
          if (typeof args[0] === "string") {
            return this.addCallbackOrWaitCollectionAvailable(this.state, args[0], OPERATION.REPLACE, args[1]);
          } else {
            return this.addCallbackOrWaitCollectionAvailable(args[0], args[1], OPERATION.REPLACE, args[2]);
          }
        }
        onAdd(...args) {
          if (typeof args[0] === "string") {
            return this.addCallbackOrWaitCollectionAvailable(this.state, args[0], OPERATION.ADD, args[1], args[2] !== false);
          } else {
            return this.addCallbackOrWaitCollectionAvailable(args[0], args[1], OPERATION.ADD, args[2], args[3] !== false);
          }
        }
        onRemove(...args) {
          if (typeof args[0] === "string") {
            return this.addCallbackOrWaitCollectionAvailable(this.state, args[0], OPERATION.DELETE, args[1]);
          } else {
            return this.addCallbackOrWaitCollectionAvailable(args[0], args[1], OPERATION.DELETE, args[2]);
          }
        }
        /**
         * Bind properties from a Schema instance to a target object.
         * Changes will be automatically reflected on the target object.
         */
        bindTo(from, to, properties, immediate = true) {
          const metadata = from.constructor[Symbol.metadata];
          if (!properties) {
            properties = Object.keys(metadata).filter((key) => !isNaN(Number(key))).map((index) => metadata[index].name);
          }
          const action = () => {
            for (const prop of properties) {
              const fromValue = from[prop];
              if (fromValue !== void 0) {
                to[prop] = fromValue;
              }
            }
          };
          if (immediate) {
            action();
          }
          return this.addCallback(from[$refId], OPERATION.REPLACE, action);
        }
        triggerChanges(allChanges) {
          this.uniqueRefIds.clear();
          this.isTriggering = true;
          for (let i = 0, l = allChanges.length; i < l; i++) {
            const change = allChanges[i];
            const refId = change.refId;
            const ref = change.ref;
            const $callbacks = this.callbacks[refId];
            if (!$callbacks) {
              continue;
            }
            if ((change.op & OPERATION.DELETE) === OPERATION.DELETE && Schema.isSchema(change.previousValue)) {
              const childRefId = change.previousValue[$refId];
              const deleteCallbacks = this.callbacks[childRefId]?.[OPERATION.DELETE];
              if (deleteCallbacks) {
                for (let j = deleteCallbacks.length - 1; j >= 0; j--) {
                  try {
                    deleteCallbacks[j]();
                  } catch (e) {
                    console.error(e);
                  }
                }
              }
            }
            if (Schema.isSchema(ref)) {
              if (!this.uniqueRefIds.has(refId)) {
                const replaceCallbacks = $callbacks[OPERATION.REPLACE];
                if (replaceCallbacks) {
                  for (let j = replaceCallbacks.length - 1; j >= 0; j--) {
                    try {
                      replaceCallbacks[j]();
                    } catch (e) {
                      console.error(e);
                    }
                  }
                }
              }
              const fieldCallbacks = $callbacks[change.field];
              if (fieldCallbacks) {
                for (let j = fieldCallbacks.length - 1; j >= 0; j--) {
                  try {
                    fieldCallbacks[j](change.value, change.previousValue);
                  } catch (e) {
                    console.error(e);
                  }
                }
              }
            } else {
              const dynamicIndex = change.dynamicIndex ?? change.field;
              if ((change.op & OPERATION.DELETE) === OPERATION.DELETE) {
                if (change.previousValue !== void 0) {
                  const deleteCallbacks = $callbacks[OPERATION.DELETE];
                  if (deleteCallbacks) {
                    for (let j = deleteCallbacks.length - 1; j >= 0; j--) {
                      try {
                        deleteCallbacks[j](change.previousValue, dynamicIndex);
                      } catch (e) {
                        console.error(e);
                      }
                    }
                  }
                }
                if ((change.op & OPERATION.ADD) === OPERATION.ADD) {
                  const addCallbacks = $callbacks[OPERATION.ADD];
                  if (addCallbacks) {
                    for (let j = addCallbacks.length - 1; j >= 0; j--) {
                      try {
                        addCallbacks[j](change.value, dynamicIndex);
                      } catch (e) {
                        console.error(e);
                      }
                    }
                  }
                }
              } else if ((change.op & OPERATION.ADD) === OPERATION.ADD && change.previousValue !== change.value) {
                const addCallbacks = $callbacks[OPERATION.ADD];
                if (addCallbacks) {
                  for (let j = addCallbacks.length - 1; j >= 0; j--) {
                    try {
                      addCallbacks[j](change.value, dynamicIndex);
                    } catch (e) {
                      console.error(e);
                    }
                  }
                }
              }
              if (change.value !== change.previousValue) {
                const replaceCallbacks = $callbacks[OPERATION.REPLACE];
                if (replaceCallbacks) {
                  for (let j = replaceCallbacks.length - 1; j >= 0; j--) {
                    try {
                      replaceCallbacks[j](dynamicIndex, change.value);
                    } catch (e) {
                      console.error(e);
                    }
                  }
                }
              }
            }
            this.uniqueRefIds.add(refId);
          }
          this.isTriggering = false;
        }
      };
      Callbacks = {
        /**
         * Get the new callbacks standard API.
         *
         * Usage:
         * ```ts
         * const callbacks = Callbacks.get(roomOrDecoder);
         *
         * // Listen to property changes
         * callbacks.listen("currentTurn", (currentValue, previousValue) => { ... });
         *
         * // Listen to collection additions
         * callbacks.onAdd("entities", (entity, sessionId) => {
         *     // Nested property listening
         *     callbacks.listen(entity, "hp", (currentHp, previousHp) => { ... });
         * });
         *
         * // Listen to collection removals
         * callbacks.onRemove("entities", (entity, sessionId) => { ... });
         *
         * // Listen to any property change on an instance
         * callbacks.onChange(entity, () => { ... });
         *
         * // Bind properties to another object
         * callbacks.bindTo(player, playerVisual);
         * ```
         *
         * @param roomOrDecoder - Room or Decoder instance to get the callbacks for.
         * @returns the new callbacks standard API.
         */
        get(roomOrDecoder) {
          if (roomOrDecoder instanceof Decoder) {
            return new StateCallbackStrategy(roomOrDecoder);
          } else if ("decoder" in roomOrDecoder.serializer) {
            return new StateCallbackStrategy(roomOrDecoder.serializer.decoder);
          } else {
            throw new Error("Invalid room or decoder");
          }
        },
        /**
         * Get the legacy callbacks API.
         *
         * We aim to deprecate this API on 1.0, and iterate on improving Callbacks.get() API.
         *
         * @param roomOrDecoder - Room or Decoder instance to get the legacy callbacks for.
         * @returns the legacy callbacks API.
         */
        getLegacy(roomOrDecoder) {
          if (roomOrDecoder instanceof Decoder) {
            return getDecoderStateCallbacks(roomOrDecoder);
          } else if ("decoder" in roomOrDecoder.serializer) {
            return getDecoderStateCallbacks(roomOrDecoder.serializer.decoder);
          }
          throw new Error("Invalid room or decoder");
        },
        getRawChanges(decoder2, callback) {
          return getRawChangesCallback(decoder2, callback);
        }
      };
      SchemaPool = class {
        constructor(factory, opts = {}) {
          __publicField(this, "_free", []);
          __publicField(this, "_factory");
          __publicField(this, "_maxSize");
          this._factory = factory;
          this._maxSize = opts.maxSize ?? Infinity;
          const preallocate = opts.preallocate ?? 0;
          for (let i = 0; i < preallocate; i++) {
            this._free.push(factory());
          }
        }
        /** Pop a pre-reset free instance, or construct a fresh one. */
        acquire() {
          return this._free.length > 0 ? this._free.pop() : this._factory();
        }
        /**
         * Reset `instance` to construction defaults and return it to the pool.
         * PRECONDITION: the instance must already be detached from the state tree
         * (removed from its parent collection/field, so the encoder released it).
         */
        release(instance) {
          Schema.reset(instance);
          if (this._free.length < this._maxSize) {
            this._free.push(instance);
          }
        }
        /** Number of instances currently available for reuse. */
        get size() {
          return this._free.length;
        }
      };
      registerType("map", { constructor: MapSchema });
      registerType("array", { constructor: ArraySchema });
      registerType("set", { constructor: SetSchema });
      registerType("collection", { constructor: CollectionSchema });
    }
  });

  // node_modules/@colyseus/schema/build/input/index.mjs
  var DEFAULT_SLOT_SIZE, LENGTH_PREFIX_WORST_CASE, _InputEncoder, InputEncoder;
  var init_input = __esm({
    "node_modules/@colyseus/schema/build/input/index.mjs"() {
      init_build2();
      init_build2();
      init_build2();
      init_build2();
      init_build2();
      init_build2();
      DEFAULT_SLOT_SIZE = 256;
      LENGTH_PREFIX_WORST_CASE = 5;
      _InputEncoder = class _InputEncoder {
        constructor(instance, options = {}) {
          __publicField(this, "instance");
          __publicField(this, "mode");
          __publicField(this, "historySize");
          __publicField(this, "_desc");
          __publicField(this, "_numFields");
          // Unreliable-mode ring: `_slots`/`_slotLens` hold each snapshot; `_outBuffer` holds the concatenated packet.
          __publicField(this, "_slots");
          __publicField(this, "_slotLens");
          __publicField(this, "_slotHead", 0);
          __publicField(this, "_slotCount", 0);
          __publicField(this, "_outBuffer");
          // Monotonic per-tick input seq (unreliable only): ++ per pushed slot. The
          // packet carries the OLDEST slot's seq once; the decoder derives each slot's
          // seq by position (slots are consecutive — every tick pushes). This is the
          // framework-owned seq that drives server-side dedupe of the redundancy ring
          // WITHOUT the user adding a seq field. Monotonic across reset() so a
          // reconnect that reuses the server buffer doesn't replay already-seen seqs.
          __publicField(this, "_seq", 0);
          // Delta delegate; setters populate its ChangeTree, `encode()` drains dirty fields.
          __publicField(this, "_encoder");
          this.instance = instance;
          this.mode = options.mode ?? "reliable";
          this.historySize = this.mode === "unreliable" ? Math.max(1, options.historySize ?? 3) : 1;
          this._desc = getEncodeDescriptor(instance);
          const numFields = this._desc.metadata?.[$numFields];
          if (numFields === void 0) {
            throw new Error(`InputEncoder: '${instance.constructor.name}' has no fields`);
          }
          this._numFields = numFields;
          for (let i = 0; i <= numFields; i++) {
            if (this._desc.names[i] !== void 0 && this._desc.encoders[i] === void 0) {
              throw new Error(`InputEncoder: non-primitive field '${this._desc.names[i]}' on '${instance.constructor.name}' is not supported. Use Encoder for state containing refs/collections.`);
            }
          }
          if (this.mode === "unreliable") {
            this._slots = new Array(this.historySize);
            this._slotLens = new Array(this.historySize).fill(0);
            for (let i = 0; i < this.historySize; i++) {
              this._slots[i] = new Uint8Array(DEFAULT_SLOT_SIZE);
            }
            this._outBuffer = new Uint8Array((DEFAULT_SLOT_SIZE + LENGTH_PREFIX_WORST_CASE) * this.historySize);
          }
          this._encoder = new Encoder(instance);
        }
        /**
         * The framework input seq of the most recently encoded tick (unreliable
         * mode): monotonic, ++ per `encode()`, kept across {@link reset}. `0` in
         * reliable mode (which sequences inputs implicitly by message count). The
         * client keys its reconciliation replay ring by this so the server's
         * seq-value ack lines up across packet loss.
         */
        get seq() {
          return this._seq;
        }
        /**
         * Encode the bound instance's delta. Returns a subarray of an internal
         * buffer — copy if retaining across calls.
         *
         * Output shape by mode:
         * - `reliable`: only changed fields, or empty when nothing changed.
         * - `unreliable`: ring of the last `historySize` deltas, length-framed
         *   per slot. A no-change tick pushes an empty (carry-forward) slot but
         *   still re-emits the ring. Empty only until the first slot is pushed.
         *
         * Buffers auto-grow on overflow; a one-time `console.warn` is
         * emitted the first time it happens.
         */
        encode() {
          const blob = this._produceDelta();
          return this.mode === "reliable" ? blob : this._pushAndEmitRing(blob);
        }
        /**
         * Reset the encoder's internal state:
         * - Drops the unreliable ring buffer.
         * - Re-marks every currently populated field as dirty, so the next
         *   `encode()` emits a fresh full snapshot.
         *
         * Useful on disconnect / reconnect / scene transitions.
         */
        reset() {
          this._slotHead = 0;
          this._slotCount = 0;
          this._encoder.discardChanges();
          const tree = this.instance[$changes];
          const values = this.instance[$values];
          for (let i = 0; i <= this._numFields; i++) {
            if (values[i] === void 0 || values[i] === null)
              continue;
            tree.markDirty(i);
          }
        }
        /**
         * Copy the bound instance's field values into `target` (a same-type instance)
         * in place — no allocation, no `Object.keys` (cf. `Schema#assign`) and no
         * `clone()`. For buffering a snapshot of the just-sent input into a reused
         * slot (e.g. a client reconciliation/replay ring) without the transport
         * having to reach into schema internals. The codec owns this because it owns
         * the field representation. The in-place / alloc-free cousin of `clone()`,
         * and the inverse direction of `Schema#assign(source)`.
         */
        copyInto(target2) {
          const src2 = this.instance[$values];
          const dst = target2[$values];
          for (let i = 0; i <= this._numFields; i++)
            dst[i] = src2[i];
        }
        // ────────────────────────────────────────────────────────────────────
        // Delta producer — one diff of the instance; caller routes by mode.
        // ────────────────────────────────────────────────────────────────────
        /** Delegate to the wrapped Encoder, then clear its dirty set. */
        _produceDelta() {
          const bytes = this._encoder.encode();
          this._encoder.discardChanges();
          return bytes;
        }
        // ────────────────────────────────────────────────────────────────────
        // Ring — push blob to current slot, concat oldest→newest, return framed packet.
        // ────────────────────────────────────────────────────────────────────
        _pushAndEmitRing(blob) {
          this._seq++;
          let slot = this._slots[this._slotHead];
          if (blob.length > slot.byteLength) {
            slot = this._slots[this._slotHead] = _InputEncoder._grow(slot, blob.length, "unreliable ring slot");
          }
          slot.set(blob);
          this._slotLens[this._slotHead] = blob.length;
          this._slotHead = (this._slotHead + 1) % this.historySize;
          if (this._slotCount < this.historySize)
            this._slotCount++;
          return this._emitRing();
        }
        _emitRing() {
          const baseSeq = this._seq - this._slotCount + 1;
          let needed = LENGTH_PREFIX_WORST_CASE;
          for (let i = 0; i < this._slotCount; i++) {
            needed += this._slotLens[i] + LENGTH_PREFIX_WORST_CASE;
          }
          let out = this._outBuffer;
          if (needed > out.byteLength) {
            out = this._outBuffer = _InputEncoder._grow(out, needed, "unreliable output packet");
          }
          const outIt = { offset: 0 };
          encode.number(out, baseSeq, outIt);
          const oldest = (this._slotHead - this._slotCount + this.historySize) % this.historySize;
          for (let i = 0; i < this._slotCount; i++) {
            const idx = (oldest + i) % this.historySize;
            const len = this._slotLens[idx];
            encode.number(out, len, outIt);
            out.set(this._slots[idx].subarray(0, len), outIt.offset);
            outIt.offset += len;
          }
          return out.subarray(0, outIt.offset);
        }
        static _grow(buf, needed, where) {
          const newSize = Math.max(needed, buf.byteLength * 2);
          if (!_InputEncoder._warned) {
            _InputEncoder._warned = true;
            console.warn(`@colyseus/schema/input: InputEncoder buffer overflow in ${where}. Growing to ${newSize} bytes.`);
          }
          return new Uint8Array(newSize);
        }
      };
      // ────────────────────────────────────────────────────────────────────
      // Buffer growth. Writes past `byteLength` silently drop but `it.offset` still advances, so callers detect overflow via `offset > byteLength` and re-encode into the grown buffer.
      // ────────────────────────────────────────────────────────────────────
      __publicField(_InputEncoder, "_warned", false);
      InputEncoder = _InputEncoder;
    }
  });

  // node_modules/@colyseus/sdk/build/core/utils.mjs
  function now() {
    return typeof performance !== "undefined" ? performance.now() : Date.now();
  }
  var init_utils = __esm({
    "node_modules/@colyseus/sdk/build/core/utils.mjs"() {
    }
  });

  // node_modules/@colyseus/sdk/build/debug-channel.mjs
  function publishDebug(channel, handle) {
    if (receiver) {
      receiver(channel, handle);
      return;
    }
    buffer.push([channel, makeRef(handle)]);
    if (buffer.length > MAX_BUFFERED) {
      buffer.shift();
    }
  }
  function debugOverlayActive() {
    return receiver !== void 0;
  }
  var makeRef, MAX_BUFFERED, buffer, receiver;
  var init_debug_channel = __esm({
    "node_modules/@colyseus/sdk/build/debug-channel.mjs"() {
      makeRef = typeof WeakRef !== "undefined" ? (h) => new WeakRef(h) : (h) => ({ deref: () => h });
      MAX_BUFFERED = 64;
      buffer = [];
    }
  });

  // node_modules/@colyseus/sdk/build/core/schema-reflect.mjs
  function refIdOf(instance) {
    return instance[$refId];
  }
  function metadataOf(instance) {
    return instance.constructor[$METADATA];
  }
  function fieldIndexOf(instance, field) {
    const idx = metadataOf(instance)?.[field];
    return typeof idx === "number" ? idx : -1;
  }
  function scalarFieldNamesOf(instance) {
    const meta = metadataOf(instance);
    if (!meta)
      return [];
    const names = [];
    for (let i = 0; ; i++) {
      const f = meta[i];
      if (!f || typeof f.name !== "string")
        break;
      if (typeof f.type === "string")
        names.push(f.name);
    }
    return names;
  }
  function scalarFieldsOf(instance) {
    const meta = metadataOf(instance);
    const fields = [];
    const numeric = [];
    if (meta) {
      for (let i = 0; ; i++) {
        const f = meta[i];
        if (!f || typeof f.name !== "string")
          break;
        if (typeof f.type !== "string")
          continue;
        fields.push(f.name);
        if (NON_NUMERIC_SCALAR[f.type] === void 0)
          numeric.push(f.name);
      }
    }
    return { fields, numeric };
  }
  function quantizeAutoNumber(v) {
    if (Number.isNaN(v))
      return 0;
    if (!Number.isFinite(v))
      return v > 0 ? Number.MAX_SAFE_INTEGER : -Number.MAX_SAFE_INTEGER;
    if (v !== (v | 0)) {
      if (Math.abs(v) <= 34028235e31) {
        const f = Math.fround(v);
        if (Math.abs(Math.abs(f) - Math.abs(v)) < 1e-4)
          return f;
      }
    }
    return v;
  }
  function wireQuantizerOf(instance, field) {
    const meta = metadataOf(instance);
    const idx = meta?.[field];
    const decl = typeof idx === "number" ? meta[idx] : void 0;
    switch (decl?.type) {
      case "float32":
        return Math.fround;
      case "number":
        return quantizeAutoNumber;
      default:
        return identityQuantizer;
    }
  }
  function makeUnrolledSnapshot(fieldNames) {
    if (fieldNames.length > SNAPSHOT_UNROLL_WIDTH) {
      const names = fieldNames;
      return (e) => {
        const o = {};
        for (let i = 0; i < names.length; i++)
          o[names[i]] = e[names[i]];
        return o;
      };
    }
    const n0 = fieldNames[0], n1 = fieldNames[1], n2 = fieldNames[2], n3 = fieldNames[3], n4 = fieldNames[4], n5 = fieldNames[5], n6 = fieldNames[6], n7 = fieldNames[7], n8 = fieldNames[8], n9 = fieldNames[9], n10 = fieldNames[10], n11 = fieldNames[11], n12 = fieldNames[12], n13 = fieldNames[13], n14 = fieldNames[14], n15 = fieldNames[15];
    return (e) => {
      const o = {};
      if (n0 !== void 0)
        o[n0] = e[n0];
      if (n1 !== void 0)
        o[n1] = e[n1];
      if (n2 !== void 0)
        o[n2] = e[n2];
      if (n3 !== void 0)
        o[n3] = e[n3];
      if (n4 !== void 0)
        o[n4] = e[n4];
      if (n5 !== void 0)
        o[n5] = e[n5];
      if (n6 !== void 0)
        o[n6] = e[n6];
      if (n7 !== void 0)
        o[n7] = e[n7];
      if (n8 !== void 0)
        o[n8] = e[n8];
      if (n9 !== void 0)
        o[n9] = e[n9];
      if (n10 !== void 0)
        o[n10] = e[n10];
      if (n11 !== void 0)
        o[n11] = e[n11];
      if (n12 !== void 0)
        o[n12] = e[n12];
      if (n13 !== void 0)
        o[n13] = e[n13];
      if (n14 !== void 0)
        o[n14] = e[n14];
      if (n15 !== void 0)
        o[n15] = e[n15];
      return o;
    };
  }
  var $METADATA, $VALUES, NON_NUMERIC_SCALAR, identityQuantizer, SNAPSHOT_UNROLL_WIDTH;
  var init_schema_reflect = __esm({
    "node_modules/@colyseus/sdk/build/core/schema-reflect.mjs"() {
      init_build2();
      $METADATA = Symbol.metadata ?? Symbol.for("Symbol.metadata");
      $VALUES = $values;
      NON_NUMERIC_SCALAR = {
        string: true,
        boolean: true,
        bigint64: true,
        biguint64: true
      };
      identityQuantizer = (v) => v;
      SNAPSHOT_UNROLL_WIDTH = 16;
    }
  });

  // node_modules/@colyseus/sdk/build/input/InputHandle.mjs
  var MAX_VARINT, RELIABLE_STAMP_MAX, ringStampMax, _InputHandleImpl, InputHandleImpl;
  var init_InputHandle = __esm({
    "node_modules/@colyseus/sdk/build/input/InputHandle.mjs"() {
      init_build2();
      init_build();
      init_utils();
      init_debug_channel();
      init_schema_reflect();
      MAX_VARINT = 9;
      RELIABLE_STAMP_MAX = MAX_VARINT;
      ringStampMax = (historySize, both) => (both ? 2 : 1) * (MAX_VARINT + 4 + MAX_VARINT * historySize);
      _InputHandleImpl = class _InputHandleImpl {
        constructor(host, data, encoder, opts) {
          __publicField(this, "data");
          __publicField(this, "_host");
          __publicField(this, "_encoder");
          // Reused frame buffer — safe ONLY because every transport copies synchronously
          // on send (browser ws.send snapshots; H3 frame() copies before write). A
          // transport that queued the view uncopied would see it overwritten next send.
          __publicField(this, "_scratch", new Uint8Array(2048));
          // Cached framed-packet view into `_scratch`; re-made when the packet size
          // changes (delta bodies vary) or `_scratch` grows — so it mostly pays off on
          // steady no-change frames.
          __publicField(this, "_framed", null);
          // Input round-trip state (one handle per room).
          __publicField(this, "_sentCount", 0);
          // reliable inputs transmitted
          __publicField(this, "_lastProcessed", 0);
          // server-acked (consumedCount)
          __publicField(this, "_epoch", 0);
          // reset counter — see InputHandle.epoch
          // RTT send-time ring (seq % size → send time); avoids per-send Map churn.
          // Sized WITH the replay ring (one seq window — replay and RTT age out together).
          __publicField(this, "_sendTimes");
          __publicField(this, "_inputBufferSize");
          __publicField(this, "_inputBuffer", null);
          // lazily allocated (needs data ctor)
          // Per-seq reckonTime stamp (server-clock ms), parallel to _inputBuffer — the
          // reconciler reads it back as ctx.reckonTime on the live step AND on replay, so
          // both hit-test at the exact instant the server rewinds to. Sized = replay ring.
          // Lazily allocated AND only when reckon stamping is on (`_stampReckon`): a room
          // without reckon lag-comp never rewinds to it, so we don't track it (reckonTimeAt
          // then reads 0 and the controller resolves ctx.reckonTime to serverNow()).
          __publicField(this, "_reckonTimes", null);
          // Reckon instant of the in-flight send() — computed in send() when stamping,
          // stamped on the wire AND recorded into _reckonTimes by _recordSent (same value
          // both). 0 when not stamping.
          __publicField(this, "_pendingReckon", 0);
          // Running baseline for the DELTA-CODED reliable stamp: the last timeline u32
          // sent. Each stamped send transmits `stamp − _lastStamp` (signed, ≈ one fixed
          // step per tick → ~1 byte vs a raw 4-byte u32); the server mirrors this baseline
          // and reliable+in-order keeps the two locked. reset() re-zeros it so the first
          // delta after a (re)connect carries the absolute, re-syncing with the server's
          // freshly-allocated baseline.
          __publicField(this, "_lastStamp", 0);
          // Per-seq timeline stamps for the UNRELIABLE ring, indexed `seq % historySize`
          // — exactly the slots a packet carries, so the index can't collide. Lazily
          // allocated, and only when the room asked for stamps. See _writeRingStamps.
          __publicField(this, "_stampRing", null);
          // Parallel to _stampRing, BOTH mode only: the renderDelta each slot was
          // sampled with, so the block can carry the exact value per slot.
          __publicField(this, "_renderDeltaRing", null);
          // Slots the encoder's ring currently carries (≤ historySize). Tracked, not
          // derived from `seq`: `reset()` drops the ring but keeps the seq monotonic.
          __publicField(this, "_ringSlots", 0);
          // Dev diagnostic (see _warnUnknownFields): unknown data keys already warned.
          __publicField(this, "_warnedUnknownKeys", null);
          // Lag-comp stamp (server INPUT_OPTIONS handshake): which timeline(s) each
          // reliable input is prefixed with, DELTA-CODED on the wire (see _lastStamp).
          // Both → [varint Δreckon][u16 renderDelta]; reckon-only → [varint Δreckon];
          // render-only → [varint Δrender]; neither → no prefix.
          __publicField(this, "_stampRender", false);
          __publicField(this, "_stampReckon", false);
          // Optional per-send gate (app `allowRewind`): when set, only inputs it returns
          // true for carry the stamp — the rest skip it (and the TIMED bit), trimming the
          // timestamp on frames the server won't rewind (e.g. non-firing inputs). The
          // delta baseline (`_lastStamp`) only advances on stamped sends, so it stays
          // locked with the server across the gaps. Absent ⇒ stamp every reliable input.
          __publicField(this, "_allowRewind");
          // Send observers (the prediction layer subscribes here to step its simulation
          // on each send — see onSend). null until the first subscribe, so a handle used
          // without prediction pays nothing (no allocation, no per-send dispatch).
          // COPY-ON-WRITE: subscribe/unsubscribe replace the array (cold path), so the
          // dispatch loop's captured ref can't skip or double-fire when a listener
          // mutates the list mid-dispatch.
          __publicField(this, "_sendListeners", null);
          // The app's interpolation buffer (ms) — how far in the past it renders remote
          // entities (e.g. a `Predict` lerp `delay`). The stamp subtracts this AND the
          // one-way latency (smoothedRtt/2) the SDK already tracks, so callers pass only
          // the interp buffer, never the latency. When the app doesn't set it explicitly,
          // `predict.reconciler`/`sim` bind `_renderDelayProvider` to the Predict lerp
          // `delay` (see bindRenderDelay) so the interp buffer and the server's rewind
          // instant stay ONE value — no two-number "keep these equal" footgun.
          __publicField(this, "_renderDelay", 0);
          __publicField(this, "_renderDelayExplicit", false);
          __publicField(this, "_renderDelayProvider");
          // Server-advertised rates: fixed step (Hz), patch interval (ms = reconcile
          // cadence), and physics sub-steps per input tick.
          __publicField(this, "_tickRate");
          __publicField(this, "_patchRate");
          __publicField(this, "_subSteps", 1);
          this._host = host;
          this.data = data;
          this._encoder = encoder;
          this._stampRender = opts?.stampRender ?? false;
          this._stampReckon = opts?.stampReckon ?? false;
          this._allowRewind = opts?.allowRewind;
          if (this._allowRewind !== void 0 && encoder.mode === "unreliable" && !_InputHandleImpl._warnedAllowRewindIgnored) {
            _InputHandleImpl._warnedAllowRewindIgnored = true;
            console.warn(`@colyseus/sdk: \`allowRewind\` is ignored on \`mode:"unreliable"\` \u2014 a packet stamps its whole redundancy ring or none of it, so excluding one input would cost bandwidth rather than save it. Use \`mode:"reliable"\` to gate the lag-comp stamp per input.`);
          }
          this._renderDelay = opts?.renderDelay ?? 0;
          this._renderDelayExplicit = opts?.renderDelay !== void 0;
          this._tickRate = opts?.tickRate;
          this._patchRate = opts?.patchRate;
          this._subSteps = opts?.subSteps ?? 1;
          const stepMs = this._tickRate ? 1e3 / this._tickRate : 1e3 / 60;
          const window2 = _InputHandleImpl.BUFFER_RTT_BUDGET_MS + (this._patchRate ?? 0);
          this._inputBufferSize = Math.max(_InputHandleImpl.BUFFER_FLOOR, Math.ceil(window2 / stepMs * _InputHandleImpl.BUFFER_HEADROOM));
          this._sendTimes = new Float64Array(this._inputBufferSize);
        }
        get mode() {
          return this._encoder.mode;
        }
        get tickRate() {
          return this._tickRate;
        }
        // `1/hz` is correctly-rounded IEEE-754 → bit-identical to the server's stepSeconds.
        get stepSeconds() {
          return this._tickRate ? 1 / this._tickRate : void 0;
        }
        get stepMs() {
          return this._tickRate ? 1e3 / this._tickRate : void 0;
        }
        get patchRate() {
          return this._patchRate;
        }
        get subSteps() {
          return this._subSteps;
        }
        // `(1/hz)/n` — the SAME expression the server's ctx.subDt uses → bit-identical dt.
        get subStepSeconds() {
          return this._tickRate ? 1 / this._tickRate / this._subSteps : void 0;
        }
        get subStepMs() {
          return this._tickRate ? 1e3 / this._tickRate / this._subSteps : void 0;
        }
        get lastProcessed() {
          return this._lastProcessed;
        }
        get sentCount() {
          return this._sentCount;
        }
        get pendingCount() {
          return this._sentCount - this._lastProcessed;
        }
        get replayBufferSize() {
          return this._inputBufferSize;
        }
        get epoch() {
          return this._epoch;
        }
        at(seq) {
          if (this._inputBuffer === null)
            return void 0;
          if (seq <= this._lastProcessed || seq > this._sentCount)
            return void 0;
          if (this._sentCount - seq >= this._inputBufferSize) {
            if (!_InputHandleImpl._warnedBufferOverflow) {
              _InputHandleImpl._warnedBufferOverflow = true;
              console.warn(`@colyseus/sdk: input replay buffer (${this._inputBufferSize}) overflowed \u2014 RTT exceeds its budget at this input rate; reconciliation may drift.`);
            }
            return void 0;
          }
          return this._inputBuffer[seq % this._inputBufferSize];
        }
        reckonTimeAt(seq) {
          if (this._reckonTimes === null)
            return 0;
          if (seq <= this._lastProcessed || seq > this._sentCount)
            return 0;
          if (this._sentCount - seq >= this._inputBufferSize)
            return 0;
          return this._reckonTimes[seq % this._inputBufferSize];
        }
        reset() {
          this._encoder.reset();
          this._sentCount = this._lastProcessed = this._encoder.seq;
          this._framed = null;
          this._lastStamp = 0;
          this._ringSlots = 0;
          this._sendTimes.fill(0);
          this._epoch++;
        }
        /**
         * @internal Bind lag-comp's `renderDelay` to a live provider — the owning
         * Predict's lerp `delay`. Called by `predict.reconciler`/`predict.sim` when
         * they wire this handle, so the remote interp buffer and the server's rewind
         * instant are derived from ONE number and can't drift apart. No-op if the app
         * passed an explicit `renderDelay` to `room.input()` — an explicit value wins.
         */
        bindRenderDelay(provider) {
          if (this._renderDelayExplicit)
            return;
          this._renderDelayProvider = provider;
        }
        /** Effective interp buffer (ms): a bound provider (the Predict lerp `delay`)
         *  when present, else the static value from `room.input()`. */
        _resolveRenderDelay() {
          return this._renderDelayProvider ? this._renderDelayProvider() : this._renderDelay;
        }
        /** Dev diagnostic (debug overlay only). An assignment to an UNDECLARED field
         *  lands as a plain own property — declared fields live behind prototype
         *  setters in the dense `$values` array and never create own keys — so any
         *  own enumerable string key missing from the schema metadata is a write
         *  that will never be encoded. Warn once per key. */
        _warnUnknownFields() {
          const meta = metadataOf(this.data);
          if (!meta)
            return;
          for (const key of Object.keys(this.data)) {
            if (meta[key] !== void 0 || this._warnedUnknownKeys?.has(key))
              continue;
            (this._warnedUnknownKeys ?? (this._warnedUnknownKeys = /* @__PURE__ */ new Set())).add(key);
            console.warn(`@colyseus/sdk input: "${key}" is not a declared field on ${this.data.constructor.name} \u2014 the write is never encoded or sent. Declare it with @type(...) on the input schema, or remove the write.`);
          }
        }
        send() {
          const conn = this._host.connection;
          if (!conn?.isOpen)
            return 0;
          if (debugOverlayActive())
            this._warnUnknownFields();
          const bytes = this._encoder.encode();
          const reliable = this._encoder.mode === "reliable";
          const stampsEnabled = this._stampReckon || this._stampRender;
          const wantStamp = stampsEnabled && reliable && (this._allowRewind === void 0 || this._allowRewind(this.data));
          const wantRingStamp = stampsEnabled && !reliable;
          const both = this._stampReckon && this._stampRender;
          const stampMax = wantStamp ? RELIABLE_STAMP_MAX + (both ? 2 : 0) : wantRingStamp ? ringStampMax(this._encoder.historySize, both) : 0;
          const totalMax = 1 + stampMax + bytes.length;
          if (totalMax > this._scratch.byteLength) {
            this._scratch = new Uint8Array(Math.max(totalMax, this._scratch.byteLength * 2));
            this._framed = null;
          }
          this._scratch[0] = (reliable ? Protocol.ROOM_INPUT_RELIABLE : Protocol.ROOM_INPUT_UNRELIABLE) | (wantStamp || wantRingStamp ? ProtocolModifier.TIMED : 0);
          const it = { offset: 1 };
          if (wantRingStamp) {
            this._writeRingStamps(it);
          } else if (wantStamp) {
            const { stamp, renderDelta } = this._sampleStamp();
            encode.number(this._scratch, stamp - this._lastStamp, it);
            this._lastStamp = stamp;
            if (both) {
              encode.uint16(this._scratch, renderDelta, it);
            }
          } else {
            this._pendingReckon = 0;
          }
          this._scratch.set(bytes, it.offset);
          const total = it.offset + bytes.length;
          if (this._framed === null || this._framed.byteLength !== total) {
            this._framed = this._scratch.subarray(0, total);
          }
          const framed = this._framed;
          let seq;
          if (reliable) {
            conn.send(framed);
            seq = ++this._sentCount;
          } else {
            conn.sendUnreliable(framed);
            seq = this._sentCount = this._encoder.seq;
          }
          this._recordSent(seq);
          return seq;
        }
        /**
         * @internal Write the unreliable channel's self-contained stamp block, then
         * leave `it` at the start of the ring body.
         *
         *     [varint k][uint32 newest][varint Δ]×(k−1)
         *     [uint16 rdNewest][varint Δrd]×(k−1)        ← BOTH mode only
         *
         * `k` is the slot count of the ring this packet carries (oldest→newest, the
         * order `InputDecoder.decodeAll` yields). `newest` is THIS send's timeline
         * instant, absolute — so a packet is readable on its own and no amount of
         * loss or reordering can desync a baseline. Each Δ walks one slot older
         * (`stamp[i] = stamp[i+1] − Δ`), which is ≈ one fixed step and so ~1 byte
         * through the self-describing number codec.
         *
         * BOTH mode appends the `renderDelta` series in the same shape, so every slot
         * carries the interp buffer + one-way latency it was actually sampled with,
         * rather than the newest slot's value smeared across the ring. Consecutive
         * values differ by ~0–1 ms (`renderDelay` is app-set and constant,
         * `smoothedRtt` is smoothed), which lands in the codec's 1-byte fixnum range —
         * so exactness costs one byte per redundant slot, and a violent RTT swing
         * degrades to at most 3 (the u16 range), never more.
         *
         * All-or-nothing: every slot in the block is stamped, or the room asked for
         * no stamps and there is no block. `allowRewind` does not apply here — the
         * block ships whole, so excluding one slot would save nothing while making
         * its neighbour's delta swing the full absolute value. The one transient
         * exception is the pre-clock-sync window, where the slots genuinely have no
         * known instant and ship as 0 for the server to read live.
         */
        _writeRingStamps(it) {
          const { stamp, renderDelta } = this._sampleStamp();
          const historySize = this._encoder.historySize;
          const seq = this._encoder.seq;
          const k = this._ringSlots = Math.min(this._ringSlots + 1, historySize);
          const ring = this._stampRing ?? (this._stampRing = new Float64Array(historySize));
          ring[seq % historySize] = stamp;
          encode.number(this._scratch, k, it);
          encode.uint32(this._scratch, stamp, it);
          this._writeSeriesDeltas(ring, seq, k, it);
          if (this._stampReckon && this._stampRender) {
            const rdRing = this._renderDeltaRing ?? (this._renderDeltaRing = new Uint16Array(historySize));
            rdRing[seq % historySize] = renderDelta;
            encode.uint16(this._scratch, renderDelta, it);
            this._writeSeriesDeltas(rdRing, seq, k, it);
          }
        }
        /** Walk `k` ring slots newest→oldest, emitting each step as a signed delta. */
        _writeSeriesDeltas(ring, seq, k, it) {
          const size = ring.length;
          for (let i = 1; i < k; i++) {
            encode.number(this._scratch, ring[(seq - i + 1) % size] - ring[(seq - i) % size], it);
          }
        }
        /**
         * @internal Sample this send's lag-comp instants from the clock, and record
         * the reckon one for {@link reckonTimeAt}.
         *
         * `renderDelta` is the interp buffer (`renderDelay`, app-set) plus the one-way
         * downstream latency (≈ `smoothedRtt/2`, ours). `stamp` is the timeline this
         * room actually rewinds on: reckon rooms ship the estimate directly — the
         * server reads its history at that index, so clock/RTT estimation error
         * cancels (client displayed f(est), server reads f(est)) — while snapshot
         * rooms ship `reckonTime − renderDelta`, the instant lerped remotes were on
         * screen. BOTH ships reckon plus the gap and lets the server subtract.
         *
         * Everything is 0 before the clock syncs, or when `allowRewind` excluded this
         * input: the server then falls back to live positions rather than trusting a
         * bogus instant.
         */
        _sampleStamp() {
          const clock = this._host.clock;
          const synced = (clock?.lastServerTime?.() ?? 0) > 0;
          const rk = synced ? Math.max(0, Math.round(clock.serverNow())) >>> 0 : 0;
          const renderDelta = synced ? Math.min(65535, Math.max(0, Math.round(this._resolveRenderDelay() + (clock.smoothedRtt?.() ?? 0) / 2))) : 0;
          this._pendingReckon = rk;
          return { stamp: this._stampReckon ? rk : rk > renderDelta ? rk - renderDelta : 0, renderDelta };
        }
        /**
         * @internal Snapshot the just-sent input into the replay ring and stamp its
         * send time, keyed by `seq`. Lets a reconciler replay unacked inputs via
         * {@link at} and the TIMED ack sample RTT. The snapshot is alloc-free through
         * the codec's `copyInto` (no `Object.keys`), which stages every field, so
         * each slot is a full snapshot independent of the wire delta encoding.
         */
        _recordSent(seq) {
          if (this._inputBuffer === null) {
            const Ctor = this.data.constructor;
            this._inputBuffer = Array.from({ length: this._inputBufferSize }, () => new Ctor());
          }
          this._encoder.copyInto(this._inputBuffer[seq % this._inputBufferSize]);
          this._sendTimes[seq % this._inputBufferSize] = now();
          if (this._stampReckon) {
            (this._reckonTimes ?? (this._reckonTimes = new Float64Array(this._inputBufferSize)))[seq % this._inputBufferSize] = this._pendingReckon;
          }
          const ls = this._sendListeners;
          if (ls !== null)
            for (let i = 0; i < ls.length; i++)
              ls[i](seq);
        }
        onSend(listener) {
          const ls = this._sendListeners;
          this._sendListeners = ls !== null ? [...ls, listener] : [listener];
          return () => {
            const cur = this._sendListeners;
            if (cur === null)
              return;
            const i = cur.indexOf(listener);
            if (i < 0)
              return;
            const next = cur.slice();
            next.splice(i, 1);
            this._sendListeners = next.length > 0 ? next : null;
          };
        }
        /**
         * @internal Feed the server's last-PROCESSED input seq (decoded from the
         * TIMED prefix). Advances {@link lastProcessed} (monotonic) and returns the
         * round-trip time sample for that ack (`now − sendTime(seq)`), or `-1` if the
         * send time is unknown. The {@link RoomClockImpl} filters/EMA-smooths the sample.
         */
        ackInput(seq) {
          if (seq <= this._lastProcessed)
            return -1;
          const aged = this._sentCount - seq >= this._inputBufferSize;
          this._lastProcessed = seq;
          if (aged)
            return -1;
          const sentAt = this._sendTimes[seq % this._inputBufferSize];
          return sentAt > 0 ? now() - sentAt : -1;
        }
      };
      // Sent-input replay ring, mirroring the server's per-client input buffer: each reliable send snapshots
      // `data` into slot `seq % size` via alloc-free `copyInto` so a reconciler can replay unacked inputs.
      // Size = worst-case in-flight = (RTT + patch interval) × input rate. tickRate/patchRate from the
      // handshake (ack rides the patch, so lags up to one interval); RTT is budgeted generously. Floored
      // at 64; grows for high input rates where 64 would silently overflow (aged-out entries warn once).
      __publicField(_InputHandleImpl, "BUFFER_FLOOR", 64);
      __publicField(_InputHandleImpl, "BUFFER_RTT_BUDGET_MS", 1e3);
      __publicField(_InputHandleImpl, "BUFFER_HEADROOM", 1.5);
      __publicField(_InputHandleImpl, "_warnedBufferOverflow", false);
      __publicField(_InputHandleImpl, "_warnedAllowRewindIgnored", false);
      InputHandleImpl = _InputHandleImpl;
    }
  });

  // node_modules/@colyseus/sdk/build/RoomClock.mjs
  var NULL_CLOCK, _RoomClockImpl, RoomClockImpl;
  var init_RoomClock = __esm({
    "node_modules/@colyseus/sdk/build/RoomClock.mjs"() {
      init_utils();
      NULL_CLOCK = Object.freeze({
        now: () => now(),
        serverNow: () => now(),
        renderNow: () => now(),
        rtt: () => 0,
        smoothedRtt: () => 0,
        jitter: () => 0,
        lastServerTime: () => 0,
        patchInterval: () => 0,
        setPatchInterval: (_ms) => {
        },
        sample: (_sNow, _rttSample) => {
        }
      });
      _RoomClockImpl = class _RoomClockImpl {
        constructor() {
          __publicField(this, "_clockOffset", 0);
          // serverTime - clientTime at sample time
          __publicField(this, "_clockHasSample", false);
          __publicField(this, "_offsetCount", 0);
          // RTT-valid offset samples since reset (gate warmup)
          // Sliding-window-minimum of RTT (monotonic deque: values increasing front→back,
          // front = windowed min). Parallel number arrays → no per-sample object alloc.
          __publicField(this, "_rttFloorT", []);
          // sample arrival times (tNow), aligned with _rttFloorV
          __publicField(this, "_rttFloorV", []);
          // RTT values, monotonically increasing
          __publicField(this, "_rtt", 0);
          // most recent RTT sample (ms)
          __publicField(this, "_smoothedRtt", 0);
          // EMA over RTT samples
          __publicField(this, "_rttHasSample", false);
          __publicField(this, "_jitter", 0);
          // EMA of patch-arrival deviation from the cadence (ms)
          __publicField(this, "_lastRecvTime", -1);
          // arrival time of the previous patch; -1 until the first
          __publicField(this, "_lastServerTime", 0);
          // raw sNow of the last patch (snapshot stamp)
          __publicField(this, "_patchInterval", 0);
          // server patchRate (ms); 0 until advertised
          __publicField(this, "_renderTau", _RoomClockImpl.RENDER_TAU);
          // slew time-constant (ms); 0 disables
          __publicField(this, "_renderSn", 0);
          // slew-limited render-clock reading (ms since room start)
          __publicField(this, "_renderSnAt", 0);
        }
        // local time (now()) the render clock last advanced
        /** Estimated server clock: **milliseconds since room start** (the server's
         *  `clock.elapsedTime`, reconstructed via the wire `sNow` + local offset).
         *  NOT raw `performance.now()` — a portable integer-ms timeline the server's
         *  own time-keyed logic shares, so client-side reckon stays in phase.
         *  Returns the local clock until the first sample lands. */
        serverNow() {
          return now() + this._clockOffset;
        }
        /** Slew-limited render timeline — see {@link RoomClockLike.renderNow}.
         *  Free-runs at 1 ms/ms and servos toward {@link serverNow} with the
         *  time-constant set by {@link setRenderTau} (default {@link RENDER_TAU});
         *  `τ ≤ 0` disables the slew and returns `serverNow()` verbatim. Idempotent
         *  within a frame: it advances only on the first call each frame (guarded on
         *  the local clock), so reading it once per tracked entity doesn't over-step
         *  it. */
        renderNow() {
          const target2 = this.serverNow();
          if (this._renderTau <= 0) {
            return target2;
          }
          const t2 = now();
          if (this._renderSn === 0) {
            this._renderSn = target2;
            this._renderSnAt = t2;
            return this._renderSn;
          }
          const dt = Math.min(t2 - this._renderSnAt, 100);
          if (dt < 0.5) {
            return this._renderSn;
          }
          this._renderSnAt = t2;
          this._renderSn += dt;
          if (Math.abs(target2 - this._renderSn) > _RoomClockImpl.RENDER_SNAP) {
            this._renderSn = target2;
            return this._renderSn;
          }
          this._renderSn += (target2 - this._renderSn) * (1 - Math.exp(-dt / this._renderTau));
          return this._renderSn;
        }
        /** Set the {@link renderNow} slew time-constant (ms). `≤ 0` disables slewing
         *  (renderNow == serverNow). Larger = smoother, but offset corrections lag
         *  longer. */
        setRenderTau(milliseconds) {
          this._renderTau = milliseconds > 0 ? milliseconds : 0;
        }
        /** Local monotonic clock (ms): the client's own reading WITHOUT the server
         *  offset — the base {@link serverNow} adds the offset to. Use it for
         *  self-imposed relative cooldowns (`now() - lastAction >= COOLDOWN_MS`): they
         *  need only a steady rate, not clock sync, so this avoids the offset-EMA
         *  jitter `serverNow()` carries. @see RoomClockLike.now */
        now() {
          return now();
        }
        /** Most recent RTT sample (ms). `0` until the first RTT-valid sample lands. */
        rtt() {
          return this._rtt;
        }
        /** EMA-smoothed RTT (ms). `0` until the first RTT-valid sample lands. Prefer this for forward-prediction. */
        smoothedRtt() {
          return this._smoothedRtt;
        }
        /** Connection jitter (ms): RFC 3550-style interarrival jitter — see
         *  {@link RoomClockLike.jitter}. `0` until the cadence is known and two patches land. */
        jitter() {
          return this._jitter;
        }
        /** Server-encode time (raw `sNow`) of the most recent patch. Pair with
         *  {@link serverNow} for the snapshot age (`serverNow() − lastServerTime()`).
         *  `0` until the first sample. */
        lastServerTime() {
          return this._lastServerTime;
        }
        /** Server snapshot cadence (`patchRate`, ms); `0` until the handshake
         *  advertises it. @see RoomClockLike.patchInterval */
        patchInterval() {
          return this._patchInterval;
        }
        /** Set the server snapshot cadence (ms), from the input handshake's
         *  advertised `patchRate`. Non-positive values clear it back to `0`. */
        setPatchInterval(milliseconds) {
          this._patchInterval = milliseconds > 0 ? milliseconds : 0;
        }
        /**
         * Feed a decoded TIMED sample. The input round-trip lives on the
         * {@link InputHandle} now — the Room hands us a pre-computed RTT sample.
         *
         * @param sNow       Server clock (ms since room start, `clock.elapsedTime`)
         *                   → clock offset.
         * @param rttSample  Round-trip time (ms) for the input ack this packet
         *                   carried, or `< 0` if none (no matching send / no input
         *                   yet). Filtered + EMA-smoothed here.
         */
        sample(sNow, rttSample) {
          const tNow = now();
          const a = _RoomClockImpl.EMA_ALPHA;
          const PI = this._patchInterval;
          if (this._lastRecvTime >= 0 && PI > 0) {
            const gap = tNow - this._lastRecvTime;
            const mult = Math.round(gap / PI);
            if (mult >= 1 && mult <= _RoomClockImpl.JITTER_STALL_X) {
              this._jitter += (Math.abs(gap - mult * PI) - this._jitter) * _RoomClockImpl.JITTER_GAIN;
            }
          }
          this._lastRecvTime = tNow;
          this._lastServerTime = sNow;
          if (rttSample < 0) {
            rttSample = -1;
          } else if (this._smoothedRtt > 0 && rttSample > this._smoothedRtt * _RoomClockImpl.RTT_OUTLIER_X) {
            rttSample = -1;
          }
          const offsetSample = rttSample >= 0 ? sNow + rttSample / 2 - tNow : sNow - tNow;
          if (!this._clockHasSample) {
            this._clockOffset = offsetSample;
            this._clockHasSample = true;
            if (rttSample >= 0) {
              this.pushRttFloor(rttSample, tNow);
              this._offsetCount = 1;
            }
          } else if (rttSample >= 0) {
            const floor = this.pushRttFloor(rttSample, tNow);
            const warming = this._offsetCount < _RoomClockImpl.RTT_GATE_WARMUP;
            this._offsetCount++;
            if (warming || rttSample <= floor * _RoomClockImpl.RTT_GATE_FACTOR) {
              this._clockOffset = this._clockOffset * (1 - a) + offsetSample * a;
            }
          }
          if (rttSample >= 0) {
            this._rtt = rttSample;
            if (!this._rttHasSample) {
              this._smoothedRtt = rttSample;
              this._rttHasSample = true;
            } else {
              this._smoothedRtt = this._smoothedRtt * (1 - a) + rttSample * a;
            }
          }
        }
        /**
         * Push an RTT sample into the sliding-window-minimum deque and return the
         * current windowed-min RTT (the jitter-free floor the offset gate references).
         * Standard monotonic-deque algorithm — O(1) amortized, the deque holds only
         * descending "record-low" candidates (typically 1–few entries).
         */
        pushRttFloor(rttSample, tNow) {
          const T = this._rttFloorT, V = this._rttFloorV;
          while (V.length > 0 && V[V.length - 1] >= rttSample) {
            V.pop();
            T.pop();
          }
          V.push(rttSample);
          T.push(tNow);
          const cutoff = tNow - _RoomClockImpl.RTT_GATE_WINDOW;
          while (T.length > 0 && T[0] < cutoff) {
            T.shift();
            V.shift();
          }
          return V[0];
        }
        /** Reset all state. Useful on reconnect when the room rebuilds context. */
        reset() {
          this._clockOffset = 0;
          this._clockHasSample = false;
          this._offsetCount = 0;
          this._rtt = 0;
          this._smoothedRtt = 0;
          this._rttHasSample = false;
          this._jitter = 0;
          this._lastRecvTime = -1;
          this._lastServerTime = 0;
          this._rttFloorT.length = 0;
          this._rttFloorV.length = 0;
          this._renderSn = 0;
          this._renderSnAt = 0;
        }
      };
      /** Default exponential-smoothing weight for offset + RTT EMA. */
      __publicField(_RoomClockImpl, "EMA_ALPHA", 0.1);
      /** Default slew time-constant (ms) for {@link renderNow}. ~250 ms: offset
       *  corrections smear over a few frames instead of popping, while the render
       *  timeline still tracks `serverNow()` closely in steady state. */
      __publicField(_RoomClockImpl, "RENDER_TAU", 250);
      /** Gap (ms) past which {@link renderNow} SNAPS to `serverNow()` instead of
       *  slewing. Slewing a large gap (join warmup while the offset EMA is still
       *  converging, a route-change offset jump, a tab-resume stall) would render
       *  a visible standing lag; only wobble-scale gaps get smoothed. */
      __publicField(_RoomClockImpl, "RENDER_SNAP", 250);
      /**
       * RTT samples greater than `outlierFactor × smoothedRtt` are rejected.
       * Catches tab-resume spikes once the smoothed value has converged; the
       * separate `_rttHasSample` seed prevents this from clamping early
       * legitimate samples to a stranded baseline.
       */
      __publicField(_RoomClockImpl, "RTT_OUTLIER_X", 4);
      /** RFC 3550 jitter EMA gain (1/16) — slower than the RTT/offset EMA so the
       *  reported jitter is a steady readout rather than a per-patch flicker. */
      __publicField(_RoomClockImpl, "JITTER_GAIN", 1 / 16);
      /** Arrival gaps beyond `JITTER_STALL_X ×` the cadence (a tab-resume stall), and
       *  sub-cadence bursts (mult 0), are skipped so they don't spike the jitter EMA. */
      __publicField(_RoomClockImpl, "JITTER_STALL_X", 4);
      /**
       * Clock-offset jitter gate. An offset sample is only folded into the EMA when
       * its RTT is within `RTT_GATE_FACTOR ×` the windowed-minimum RTT — i.e. the
       * packet traversed near-empty queues, so its `rtt/2` one-way estimate (and
       * thus the offset) is least corrupted by jitter. Higher-RTT samples carry
       * proportionally more jitter and are dropped (the offset just holds). This is
       * the NTP/QUIC pattern: EMA-smooth the value you report, but filter the input
       * by the low-delay floor — purely a VARIANCE reduction on `serverNow()`, which
       * is what steadies the stamped reckonTime. The held offset's small bias is
       * harmless (it cancels: predict + rewind share the stamped instant).
       */
      __publicField(_RoomClockImpl, "RTT_GATE_FACTOR", 1.2);
      /** Sliding window (ms) over which the RTT floor (gate reference) is tracked.
       *  Long enough to hold a good low-jitter sample; on a route change the stale
       *  floor expires within this horizon and the gate re-opens. */
      __publicField(_RoomClockImpl, "RTT_GATE_WINDOW", 1e4);
      /** Post-reset warmup: the first `RTT_GATE_WARMUP` RTT-valid samples BYPASS the
       *  gate (pure EMA), so the offset converges at baseline speed after a reset /
       *  reconnect. The gate drops samples, which otherwise stretches convergence —
       *  worst at high RTT, where it showed as an inflated offset.std until settled.
       *  ~3× the EMA time-constant (1/α = 10) ⇒ converged before the gate engages for
       *  steady-state variance reduction. `0` disables the warmup (gate from sample 1). */
      __publicField(_RoomClockImpl, "RTT_GATE_WARMUP", 30);
      RoomClockImpl = _RoomClockImpl;
    }
  });

  // node_modules/@colyseus/sdk/build/input/RoomInput.mjs
  var _room, _handle, _options, _encoder, _warnedIgnoredOptions, _ctorFromReflection, _stampRender, _stampReckon, _tickRate, _patchRate, _subSteps, _RoomInput_instances, warnIfIgnored_fn, RoomInput;
  var init_RoomInput = __esm({
    "node_modules/@colyseus/sdk/build/input/RoomInput.mjs"() {
      init_build2();
      init_input();
      init_build();
      init_InputHandle();
      init_RoomClock();
      RoomInput = class {
        constructor(room) {
          __privateAdd(this, _RoomInput_instances);
          __privateAdd(this, _room);
          // Impl type (not the public interface) so the TIMED decode can feed it the
          // server ack via the internal `ackInput()`.
          __privateAdd(this, _handle);
          // First-call context, kept only to diagnose later room.input(options) calls
          // whose options are ignored (the handle is created once — first call wins).
          __privateAdd(this, _options);
          __privateAdd(this, _encoder);
          __privateAdd(this, _warnedIgnoredOptions, false);
          /**
           * Schema constructor recovered via Reflection from the server's handshake
           * (the `INPUT_REFLECTION` tagged section). Falls back to `undefined` when
           * the server room didn't call `defineInput()`.
           *
           * Typed as `new () => any` (not `Schema`) on purpose — pinning to this
           * SDK's Schema type would clash with user instances coming from a
           * different copy of `@colyseus/schema` under multi-version installs.
           */
          __privateAdd(this, _ctorFromReflection);
          /** `true` when the handshake advertised the SNAPSHOT-timeline stamp
           *  (`INPUT_OPTIONS`, `InputFlags.RENDER_TIME`). */
          __privateAdd(this, _stampRender, false);
          /** `true` when the handshake advertised the RECKON-timeline stamp
           *  (`INPUT_OPTIONS`, `InputFlags.RECKON_TIME`). Set together with
           *  {@link #stampRender} ⇒ the 6-byte `[reckonTime][renderDelta]` prefix. */
          __privateAdd(this, _stampReckon, false);
          /** Server-advertised fixed simulation/input step rate (Hz) from
           *  `defineInput({ tickRate })`. */
          __privateAdd(this, _tickRate);
          /** Server-advertised state-patch interval (ms) = the reconcile cadence. */
          __privateAdd(this, _patchRate);
          /** Server-advertised physics sub-steps per input tick
           *  (`setFixedTimestep(..., { subSteps })`). */
          __privateAdd(this, _subSteps);
          __privateSet(this, _room, room);
        }
        /** Snapshot cadence (ms), so {@link Room} can feed `clock.setPatchInterval`. */
        get patchRate() {
          return __privateGet(this, _patchRate);
        }
        /**
         * Decode the `INPUT_REFLECTION` handshake section: install schema-builder
         * field descriptors on the reconstructed class so {@link InputEncoder} can
         * read its `$values` and emit non-empty packets, then cache the ctor.
         *
         * INPUT_REFLECTION is also the signal that the server called `defineInput()`
         * and will emit TIMED-prefixed state messages — so swap the default stub
         * clock for a real {@link RoomClockImpl} unless the user already replaced
         * `room.clock` with their own. Advances `it`.
         */
        applyReflection(buffer2, it, sectionEnd) {
          const inputDecoder = Reflection.decode(buffer2.subarray(0, sectionEnd), it);
          Reflection.makeEncodable(inputDecoder.state.constructor);
          __privateSet(this, _ctorFromReflection, inputDecoder.state.constructor);
          if (__privateGet(this, _room).clock === NULL_CLOCK)
            __privateGet(this, _room).clock = new RoomClockImpl();
        }
        /**
         * Decode the `INPUT_OPTIONS` handshake section.
         * `[flags uint8][tickRate varint?][patchRate varint?][subSteps varint?]`,
         * varints in bit order. Advances `it`.
         */
        applyOptions(buffer2, it) {
          const flags = buffer2[it.offset++];
          __privateSet(this, _stampRender, (flags & InputFlags.RENDER_TIME) !== 0);
          __privateSet(this, _stampReckon, (flags & InputFlags.RECKON_TIME) !== 0);
          if (flags & InputFlags.FIXED_TIMESTEP)
            __privateSet(this, _tickRate, decode.number(buffer2, it));
          if (flags & InputFlags.PATCH_RATE)
            __privateSet(this, _patchRate, decode.number(buffer2, it));
          if (flags & InputFlags.SUB_STEPS)
            __privateSet(this, _subSteps, decode.number(buffer2, it));
        }
        /** Feed the server's last-processed input seq to the handle; returns the RTT
         *  sample (or `-1` before the handle exists / when the seq aged out). */
        ackInput(inputSeq) {
          return __privateGet(this, _handle) ? __privateGet(this, _handle).ackInput(inputSeq) : -1;
        }
        /** Reset the input round-trip on reconnect (see {@link Room} reconnection). */
        reset() {
          __privateGet(this, _handle)?.reset();
        }
        /**
         * Lazily create and cache the per-room {@link InputHandle}; subsequent calls
         * return the same handle (options on later calls are ignored — a warning
         * fires once if they differ from the constructed handle's). Backs
         * `room.input(...)` — see that method for the full discovery/usage docs.
         */
        handle(options) {
          if (__privateGet(this, _handle)) {
            if (options !== void 0)
              __privateMethod(this, _RoomInput_instances, warnIfIgnored_fn).call(this, options);
            return __privateGet(this, _handle);
          }
          const Ctor = options?.type ?? __privateGet(this, _ctorFromReflection);
          if (!Ctor) {
            throw new Error("room.input(): no input schema available. The server room must call `defineInput(YourInput)`, or you can pass `{ type: YourInput }` explicitly.");
          }
          const instance = new Ctor();
          const encoder = new InputEncoder(instance, options);
          __privateSet(this, _handle, new InputHandleImpl(__privateGet(this, _room), instance, encoder, {
            stampRender: __privateGet(this, _stampRender),
            stampReckon: __privateGet(this, _stampReckon),
            renderDelay: options?.renderDelay,
            allowRewind: options?.allowRewind,
            // app gate: skip the stamp on inputs the server won't rewind
            tickRate: __privateGet(this, _tickRate),
            patchRate: __privateGet(this, _patchRate),
            subSteps: __privateGet(this, _subSteps)
          }));
          __privateSet(this, _options, options);
          __privateSet(this, _encoder, encoder);
          return __privateGet(this, _handle);
        }
      };
      _room = new WeakMap();
      _handle = new WeakMap();
      _options = new WeakMap();
      _encoder = new WeakMap();
      _warnedIgnoredOptions = new WeakMap();
      _ctorFromReflection = new WeakMap();
      _stampRender = new WeakMap();
      _stampReckon = new WeakMap();
      _tickRate = new WeakMap();
      _patchRate = new WeakMap();
      _subSteps = new WeakMap();
      _RoomInput_instances = new WeakSet();
      /** Warn (once) when a later `room.input(options)` call would have produced a
       *  different handle — those options are silently ignored (first call wins),
       *  which is invisible without this. Value fields compare against the RESOLVED
       *  config (ctor/mode/historySize), not the first call's raw options, so a
       *  textually identical second call stays silent. */
      warnIfIgnored_fn = function(later) {
        if (__privateGet(this, _warnedIgnoredOptions))
          return;
        const handle = __privateGet(this, _handle);
        const diffs = [];
        if (later.type !== void 0 && later.type !== handle.data?.constructor)
          diffs.push("type");
        if (later.mode !== void 0 && later.mode !== handle.mode)
          diffs.push("mode");
        if (later.historySize !== void 0 && handle.mode === "unreliable" && later.historySize !== __privateGet(this, _encoder).historySize)
          diffs.push("historySize");
        if (later.renderDelay !== void 0 && later.renderDelay !== __privateGet(this, _options)?.renderDelay)
          diffs.push("renderDelay");
        if (later.allowRewind !== void 0 !== (__privateGet(this, _options)?.allowRewind !== void 0))
          diffs.push("allowRewind");
        if (diffs.length === 0)
          return;
        __privateSet(this, _warnedIgnoredOptions, true);
        console.warn(`@colyseus/sdk: room.input() options ignored \u2014 the input handle was already created by an earlier call (first call wins). Differing: ${diffs.join(", ")}.`);
      };
    }
  });

  // node_modules/msgpackr/unpack.js
  function checkedRead(options) {
    try {
      if (!currentUnpackr.trusted && !sequentialMode) {
        let sharedLength = currentStructures.sharedLength || 0;
        if (sharedLength < currentStructures.length)
          currentStructures.length = sharedLength;
      }
      let result;
      arrayAllocationBudget = srcEnd - position;
      if (currentUnpackr._readStruct && src[position] < 64 && src[position] >= 32) {
        result = currentUnpackr._readStruct(src, position, srcEnd);
        src = null;
        if (!(options && options.lazy) && result)
          result = result.toJSON();
        position = srcEnd;
      } else
        result = read();
      if (bundledStrings) {
        if (position >= bundledStrings.postBundlePosition) throw new Error("Unexpected bundle position");
        position = bundledStrings.postBundlePosition;
        bundledStrings = null;
      }
      if (sequentialMode && position <= srcEnd)
        currentStructures.restoreStructures = null;
      if (position == srcEnd) {
        if (currentStructures && currentStructures.restoreStructures)
          restoreStructures();
        currentStructures = null;
        src = null;
        if (referenceMap)
          referenceMap = null;
      } else if (position > srcEnd) {
        throw new Error("Unexpected end of MessagePack data");
      } else if (!sequentialMode) {
        let jsonView;
        try {
          let remaining = 1e5;
          jsonView = JSON.stringify(result, (key, value) => {
            if (typeof value === "bigint") value = BigInt.asIntN(128, value) === value ? `${value}n` : "large bigint";
            remaining -= 1 + key.length + (value && value.type === "Buffer" && Array.isArray(value.data) ? value.data.length : 0);
            if (typeof value === "string" || Array.isArray(value)) {
              value = value.slice(0, 100);
              remaining -= value.length;
            }
            if (remaining < 0) throw new Error("Value is too large");
            return value;
          }).slice(0, 100);
        } catch (error) {
          jsonView = "(JSON view not available " + error + ")";
        }
        throw new Error("Data read, but end of buffer not reached " + jsonView);
      }
      return result;
    } catch (error) {
      if (currentStructures && currentStructures.restoreStructures)
        restoreStructures();
      clearSource();
      classifyIncomplete(error);
      throw error;
    }
  }
  function classifyIncomplete(error) {
    if (!error || typeof error != "object")
      return;
    if (position > srcEnd) {
      error.incomplete = true;
    } else if (nestedUnpackErrors.has(error)) {
      if (error.incomplete)
        error.incomplete = false;
    } else if (error instanceof RangeError && position + 8 > srcEnd || typeof error.message == "string" && error.message.startsWith("Unexpected end of buffer")) {
      error.incomplete = true;
    }
  }
  function restoreStructures() {
    for (let id in currentStructures.restoreStructures) {
      currentStructures[id] = currentStructures.restoreStructures[id];
    }
    currentStructures.restoreStructures = null;
  }
  function read() {
    let token = src[position++];
    if (token < 160) {
      if (token < 128) {
        if (token < 64)
          return token;
        else {
          let structure = currentStructures[token & 63] || currentUnpackr.getStructures && loadStructures()[token & 63];
          if (structure) {
            if (!structure.read) {
              structure.read = createStructureReader(structure, token & 63);
            }
            return structure.read();
          } else
            return token;
        }
      } else if (token < 144) {
        token -= 128;
        if (currentUnpackr.mapsAsObjects) {
          let object = {};
          for (let i = 0; i < token; i++) {
            let key = readKey();
            if (key === "__proto__")
              key = "__proto_";
            object[key] = read();
          }
          return object;
        } else {
          let map = /* @__PURE__ */ new Map();
          for (let i = 0; i < token; i++) {
            map.set(read(), read());
          }
          return map;
        }
      } else {
        token -= 144;
        let array = new Array(token);
        for (let i = 0; i < token; i++) {
          array[i] = read();
        }
        if (currentUnpackr.freezeData)
          return Object.freeze(array);
        return array;
      }
    } else if (token < 192) {
      let length = token - 160;
      if (srcStringEnd >= position) {
        return srcString.slice(position - srcStringStart, (position += length) - srcStringStart);
      }
      if (srcStringEnd == 0 && srcEnd < 140) {
        let string2 = length < 16 ? shortStringInJS(length) : longStringInJS(length);
        if (string2 != null)
          return string2;
      }
      return readFixedString(length);
    } else {
      let value;
      switch (token) {
        case 192:
          return null;
        case 193:
          if (bundledStrings) {
            value = read();
            if (typeof value !== "number") throw new Error("Invalid bundled string length");
            if (value > 0)
              return bundledStrings[1].slice(bundledStrings.position1, bundledStrings.position1 += value);
            else
              return bundledStrings[0].slice(bundledStrings.position0, bundledStrings.position0 -= value);
          }
          return C1;
        // "never-used", return special object to denote that
        case 194:
          return false;
        case 195:
          return true;
        case 196:
          value = src[position++];
          if (value === void 0)
            throw new Error("Unexpected end of buffer");
          return readBin(value);
        case 197:
          value = dataView.getUint16(position);
          position += 2;
          if (value > srcEnd - position) throw endOfMessagePackError(position + value);
          return readBin(value);
        case 198:
          value = dataView.getUint32(position);
          position += 4;
          if (value > srcEnd - position) throw endOfMessagePackError(position + value);
          return readBin(value);
        case 199:
          return readExt(src[position++]);
        case 200:
          value = dataView.getUint16(position);
          position += 2;
          return readExt(value);
        case 201:
          value = dataView.getUint32(position);
          position += 4;
          return readExt(value);
        case 202:
          value = dataView.getFloat32(position);
          if (currentUnpackr.useFloat32 > 2) {
            let multiplier = mult10[(src[position] & 127) << 1 | src[position + 1] >> 7];
            position += 4;
            return (multiplier * value + (value > 0 ? 0.5 : -0.5) >> 0) / multiplier;
          }
          position += 4;
          return value;
        case 203:
          value = dataView.getFloat64(position);
          position += 8;
          return value;
        // uint handlers
        case 204:
          return src[position++];
        case 205:
          value = dataView.getUint16(position);
          position += 2;
          return value;
        case 206:
          value = dataView.getUint32(position);
          position += 4;
          return value;
        case 207:
          if (currentUnpackr.int64AsType === "number") {
            value = dataView.getUint32(position) * 4294967296;
            value += dataView.getUint32(position + 4);
          } else if (currentUnpackr.int64AsType === "string") {
            value = dataView.getBigUint64(position).toString();
          } else if (currentUnpackr.int64AsType === "auto") {
            value = dataView.getBigUint64(position);
            if (value <= BigInt(2) << BigInt(52)) value = Number(value);
          } else
            value = dataView.getBigUint64(position);
          position += 8;
          return value;
        // int handlers
        case 208:
          return dataView.getInt8(position++);
        case 209:
          value = dataView.getInt16(position);
          position += 2;
          return value;
        case 210:
          value = dataView.getInt32(position);
          position += 4;
          return value;
        case 211:
          if (currentUnpackr.int64AsType === "number") {
            value = dataView.getInt32(position) * 4294967296;
            value += dataView.getUint32(position + 4);
          } else if (currentUnpackr.int64AsType === "string") {
            value = dataView.getBigInt64(position).toString();
          } else if (currentUnpackr.int64AsType === "auto") {
            value = dataView.getBigInt64(position);
            if (value >= BigInt(-2) << BigInt(52) && value <= BigInt(2) << BigInt(52)) value = Number(value);
          } else
            value = dataView.getBigInt64(position);
          position += 8;
          return value;
        case 212:
          value = src[position++];
          if (value == 114) {
            return recordDefinition(src[position++] & 63);
          } else {
            let extension = currentExtensions[value];
            if (extension) {
              if (extension.read) {
                position++;
                return extension.read(read());
              } else if (extension.noBuffer) {
                position++;
                return extension();
              } else {
                if (position >= srcEnd) throw endOfMessagePackError();
                return extension(src.subarray(position, ++position));
              }
            } else
              throw new Error("Unknown extension " + value);
          }
        case 213:
          value = src[position];
          if (value == 114) {
            position++;
            return recordDefinition(src[position++] & 63, src[position++]);
          } else
            return readExt(2);
        case 214:
          return readExt(4);
        case 215:
          return readExt(8);
        case 216:
          return readExt(16);
        case 217:
          value = src[position++];
          if (srcStringEnd >= position) {
            return srcString.slice(position - srcStringStart, (position += value) - srcStringStart);
          }
          return readString8(value);
        case 218:
          value = dataView.getUint16(position);
          position += 2;
          if (value > srcEnd - position) throw endOfMessagePackError(position + value);
          if (srcStringEnd >= position) {
            return srcString.slice(position - srcStringStart, (position += value) - srcStringStart);
          }
          return readString16(value);
        case 219:
          value = dataView.getUint32(position);
          position += 4;
          if (value > srcEnd - position) throw endOfMessagePackError(position + value);
          if (srcStringEnd >= position) {
            return srcString.slice(position - srcStringStart, (position += value) - srcStringStart);
          }
          return readString32(value);
        case 220:
          value = dataView.getUint16(position);
          position += 2;
          return readArray(value);
        case 221:
          value = dataView.getUint32(position);
          position += 4;
          return readArray(value);
        case 222:
          value = dataView.getUint16(position);
          position += 2;
          return readMap(value);
        case 223:
          value = dataView.getUint32(position);
          position += 4;
          return readMap(value);
        default:
          if (token >= 224)
            return token - 256;
          if (token === void 0) throw endOfMessagePackError();
          throw new Error("Unknown MessagePack token " + token);
      }
    }
  }
  function createStructureReader(structure, firstId) {
    function readObject() {
      if (readObject.count++ > inlineObjectReadThreshold && spendCompiledKeys(structure)) {
        let optimizedReadObject;
        try {
          optimizedReadObject = structure.read = new Function("r", "return function(){return " + (currentUnpackr.freezeData ? "Object.freeze" : "") + "({" + structure.map((key) => key === "__proto__" ? "__proto_:r()" : validName.test(key) ? key + ":r()" : "[" + JSON.stringify(key) + "]:r()").join(",") + "})}")(read);
        } catch (error) {
          inlineObjectReadThreshold = Infinity;
          return readObject();
        }
        structure.read0 = optimizedReadObject;
        if (structure.highByte === 0)
          structure.read = createSecondByteReader(firstId, structure.read);
        return optimizedReadObject();
      }
      let object = {};
      for (let i = 0, l = structure.length; i < l; i++) {
        let key = structure[i];
        if (key === "__proto__")
          key = "__proto_";
        object[key] = read();
      }
      if (currentUnpackr.freezeData)
        return Object.freeze(object);
      return object;
    }
    readObject.count = 0;
    structure.read0 = readObject;
    if (structure.highByte === 0) {
      return createSecondByteReader(firstId, readObject);
    }
    return readObject;
  }
  function spendCompiledKeys(structure) {
    let keysLength = structure.reduce((total, key) => total + key.length + 10, 0);
    if (keysLength > compiledKeysBudget) {
      structure.read0.count = -100;
      return false;
    }
    compiledKeysBudget -= keysLength;
    return true;
  }
  function loadStructures() {
    let loadedStructures = saveState(() => {
      src = null;
      return currentUnpackr.getStructures();
    }, 0, true);
    return currentStructures = currentUnpackr._mergeStructures(loadedStructures, currentStructures);
  }
  function readStringJS(length) {
    let result;
    if (length < 16) {
      if (result = shortStringInJS(length))
        return result;
    }
    if (length > 64 && decoder)
      return decoder.decode(src.subarray(position, position += length));
    const end = position + length;
    const units = [];
    result = "";
    while (position < end) {
      const byte1 = src[position++];
      if ((byte1 & 128) === 0) {
        units.push(byte1);
      } else if ((byte1 & 224) === 192) {
        if (byte1 < 194 || position >= end || (src[position] & 192) !== 128) {
          units.push(65533);
        } else {
          const byte2 = src[position++] & 63;
          units.push((byte1 & 31) << 6 | byte2);
        }
      } else if ((byte1 & 240) === 224) {
        const byte2 = position < end ? src[position] : 0;
        if (position >= end || (byte2 & 192) !== 128 || byte1 === 224 && byte2 < 160 || byte1 === 237 && byte2 >= 160) {
          units.push(65533);
        } else {
          position++;
          if (position >= end || (src[position] & 192) !== 128) {
            units.push(65533);
          } else {
            const byte3 = src[position++] & 63;
            units.push((byte1 & 31) << 12 | (byte2 & 63) << 6 | byte3);
          }
        }
      } else if ((byte1 & 248) === 240) {
        const byte2 = position < end ? src[position] : 0;
        if (byte1 > 244 || position >= end || (byte2 & 192) !== 128 || byte1 === 240 && byte2 < 144 || byte1 === 244 && byte2 >= 144) {
          units.push(65533);
        } else {
          position++;
          if (position >= end || (src[position] & 192) !== 128) {
            units.push(65533);
          } else {
            const byte3 = src[position++] & 63;
            if (position >= end || (src[position] & 192) !== 128) {
              units.push(65533);
            } else {
              const byte4 = src[position++] & 63;
              let unit = (byte1 & 7) << 18 | (byte2 & 63) << 12 | byte3 << 6 | byte4;
              unit -= 65536;
              units.push(unit >>> 10 & 1023 | 55296);
              units.push(56320 | unit & 1023);
            }
          }
        }
      } else {
        units.push(65533);
      }
      if (units.length >= 4096) {
        result += fromCharCode.apply(String, units);
        units.length = 0;
      }
    }
    if (units.length > 0) {
      result += fromCharCode.apply(String, units);
    }
    return result;
  }
  function endOfMessagePackError(end) {
    let error = new Error("Unexpected end of MessagePack data");
    error.incomplete = true;
    if (end > srcEnd && position <= srcEnd)
      error.missingBytes = end - srcEnd;
    return error;
  }
  function readArray(length) {
    if (length > srcEnd - position || (arrayAllocationBudget -= length) < 0) throw endOfMessagePackError(position + length);
    let array = new Array(length);
    for (let i = 0; i < length; i++) {
      array[i] = read();
    }
    if (currentUnpackr.freezeData)
      return Object.freeze(array);
    return array;
  }
  function readMap(length) {
    if (length > (srcEnd - position) / 2) throw endOfMessagePackError(position + 2 * length);
    if (currentUnpackr.mapsAsObjects) {
      let object = {};
      for (let i = 0; i < length; i++) {
        let key = readKey();
        if (key === "__proto__")
          key = "__proto_";
        object[key] = read();
      }
      return object;
    } else {
      let map = /* @__PURE__ */ new Map();
      for (let i = 0; i < length; i++) {
        map.set(read(), read());
      }
      return map;
    }
  }
  function longStringInJS(length) {
    let start = position;
    if (src.latin1Slice) {
      let end = start + length;
      if (end > srcEnd)
        return;
      for (let i = start; i < end; i++) {
        if ((src[i] & 128) > 0)
          return;
      }
      position = end;
      return src.latin1Slice(start, end);
    }
    let bytes = new Array(length);
    for (let i = 0; i < length; i++) {
      const byte = src[position++];
      if ((byte & 128) > 0) {
        position = start;
        return;
      }
      bytes[i] = byte;
    }
    return fromCharCode.apply(String, bytes);
  }
  function shortStringInJS(length) {
    if (length < 4) {
      if (length < 2) {
        if (length === 0)
          return "";
        else {
          let a = src[position++];
          if ((a & 128) > 1) {
            position -= 1;
            return;
          }
          return fromCharCode(a);
        }
      } else {
        let a = src[position++];
        let b = src[position++];
        if ((a & 128) > 0 || (b & 128) > 0) {
          position -= 2;
          return;
        }
        if (length < 3)
          return fromCharCode(a, b);
        let c = src[position++];
        if ((c & 128) > 0) {
          position -= 3;
          return;
        }
        return fromCharCode(a, b, c);
      }
    } else {
      let a = src[position++];
      let b = src[position++];
      let c = src[position++];
      let d = src[position++];
      if ((a & 128) > 0 || (b & 128) > 0 || (c & 128) > 0 || (d & 128) > 0) {
        position -= 4;
        return;
      }
      if (length < 6) {
        if (length === 4)
          return fromCharCode(a, b, c, d);
        else {
          let e = src[position++];
          if ((e & 128) > 0) {
            position -= 5;
            return;
          }
          return fromCharCode(a, b, c, d, e);
        }
      } else if (length < 8) {
        let e = src[position++];
        let f = src[position++];
        if ((e & 128) > 0 || (f & 128) > 0) {
          position -= 6;
          return;
        }
        if (length < 7)
          return fromCharCode(a, b, c, d, e, f);
        let g = src[position++];
        if ((g & 128) > 0) {
          position -= 7;
          return;
        }
        return fromCharCode(a, b, c, d, e, f, g);
      } else {
        let e = src[position++];
        let f = src[position++];
        let g = src[position++];
        let h = src[position++];
        if ((e & 128) > 0 || (f & 128) > 0 || (g & 128) > 0 || (h & 128) > 0) {
          position -= 8;
          return;
        }
        if (length < 10) {
          if (length === 8)
            return fromCharCode(a, b, c, d, e, f, g, h);
          else {
            let i = src[position++];
            if ((i & 128) > 0) {
              position -= 9;
              return;
            }
            return fromCharCode(a, b, c, d, e, f, g, h, i);
          }
        } else if (length < 12) {
          let i = src[position++];
          let j = src[position++];
          if ((i & 128) > 0 || (j & 128) > 0) {
            position -= 10;
            return;
          }
          if (length < 11)
            return fromCharCode(a, b, c, d, e, f, g, h, i, j);
          let k = src[position++];
          if ((k & 128) > 0) {
            position -= 11;
            return;
          }
          return fromCharCode(a, b, c, d, e, f, g, h, i, j, k);
        } else {
          let i = src[position++];
          let j = src[position++];
          let k = src[position++];
          let l = src[position++];
          if ((i & 128) > 0 || (j & 128) > 0 || (k & 128) > 0 || (l & 128) > 0) {
            position -= 12;
            return;
          }
          if (length < 14) {
            if (length === 12)
              return fromCharCode(a, b, c, d, e, f, g, h, i, j, k, l);
            else {
              let m = src[position++];
              if ((m & 128) > 0) {
                position -= 13;
                return;
              }
              return fromCharCode(a, b, c, d, e, f, g, h, i, j, k, l, m);
            }
          } else {
            let m = src[position++];
            let n = src[position++];
            if ((m & 128) > 0 || (n & 128) > 0) {
              position -= 14;
              return;
            }
            if (length < 15)
              return fromCharCode(a, b, c, d, e, f, g, h, i, j, k, l, m, n);
            let o = src[position++];
            if ((o & 128) > 0) {
              position -= 15;
              return;
            }
            return fromCharCode(a, b, c, d, e, f, g, h, i, j, k, l, m, n, o);
          }
        }
      }
    }
  }
  function readOnlyJSString() {
    let token = src[position++];
    let length;
    if (token < 192) {
      length = token - 160;
    } else {
      switch (token) {
        case 217:
          length = src[position++];
          break;
        case 218:
          length = dataView.getUint16(position);
          position += 2;
          break;
        case 219:
          length = dataView.getUint32(position);
          position += 4;
          break;
        default:
          throw new Error("Expected string");
      }
    }
    let end = position + (length < 0 ? 1 : length);
    if (!(end <= srcEnd)) throw endOfMessagePackError(end);
    if (length > 0 && position < bundlesEnd) spendCopy(Math.min(length, bundlesEnd - position), 1);
    if (end > bundlesEnd) bundlesEnd = end;
    return readStringJS(length);
  }
  function readBin(length) {
    return currentUnpackr.copyBuffers ? (
      // specifically use the copying slice (not the node one)
      Uint8Array.prototype.slice.call(src, position, position += length)
    ) : src.subarray(position, position += length);
  }
  function readExt(length) {
    if (length >= srcEnd - position) throw endOfMessagePackError(position + 1 + length);
    let type2 = src[position++];
    if (currentExtensions[type2]) {
      let end;
      return currentExtensions[type2](src.subarray(position, end = position += length), (readPosition) => {
        position = readPosition;
        try {
          return read();
        } finally {
          position = end;
        }
      });
    } else
      throw new Error("Unknown extension type " + type2);
  }
  function readKey() {
    let length = src[position++];
    if (length >= 160 && length < 192) {
      length = length - 160;
      if (srcStringEnd >= position)
        return srcString.slice(position - srcStringStart, (position += length) - srcStringStart);
      else if (!(srcStringEnd == 0 && srcEnd < 180))
        return readFixedString(length);
    } else {
      position--;
      return asSafeString(read());
    }
    if (length > srcEnd - position) throw endOfMessagePackError(position + length);
    let key = (length << 5 ^ (length > 1 ? dataView.getUint16(position) : length > 0 ? src[position] : 0)) & 4095;
    let entry = keyCache[key];
    let checkPosition = position;
    let end = position + length - 3;
    let chunk;
    let i = 0;
    if (entry && entry.bytes == length) {
      while (checkPosition < end) {
        chunk = dataView.getUint32(checkPosition);
        if (chunk != entry[i++]) {
          checkPosition = 1879048192;
          break;
        }
        checkPosition += 4;
      }
      end += 3;
      while (checkPosition < end) {
        chunk = src[checkPosition++];
        if (chunk != entry[i++]) {
          checkPosition = 1879048192;
          break;
        }
      }
      if (checkPosition === end) {
        position = checkPosition;
        return entry.string;
      }
      end -= 3;
      checkPosition = position;
    }
    entry = [];
    keyCache[key] = entry;
    entry.bytes = length;
    while (checkPosition < end) {
      chunk = dataView.getUint32(checkPosition);
      entry.push(chunk);
      checkPosition += 4;
    }
    end += 3;
    while (checkPosition < end) {
      chunk = src[checkPosition++];
      entry.push(chunk);
    }
    let string2 = length < 16 ? shortStringInJS(length) : longStringInJS(length);
    if (string2 != null)
      return entry.string = string2;
    return entry.string = readFixedString(length);
  }
  function spendCopy(count, bytesPerItem) {
    if (!(count > 0)) return;
    let excess = count - copyAllowance;
    if (excess > 0) {
      if (excess * bytesPerItem > expansionBudget)
        throw new Error(`Expansion of repeated references exceeds ${MAX_EXPANSION} bytes`);
      expansionBudget -= excess * bytesPerItem;
      copyAllowance = 0;
    } else
      copyAllowance = -excess;
  }
  function bigintToString(value) {
    spendCopy(BigInt.asIntN(65, value) === value ? 7 : Math.ceil(value.toString(16).length * 0.4), 24);
    return value.toString();
  }
  function scalar(value) {
    if (value !== null && typeof value === "object")
      throw new Error("Invalid extension content, expected a primitive value but got an object");
    return typeof value === "bigint" ? bigintToString(value) : value;
  }
  function asSafeString(property) {
    if (typeof property === "string") return property;
    if (typeof property === "bigint") return bigintToString(property);
    if (typeof property === "number" || typeof property === "boolean") return property.toString();
    if (property == null) return property + "";
    if (currentUnpackr.allowArraysInMapKeys && Array.isArray(property)) {
      spendCopy(property.reduce((total, item) => total + (Array.isArray(item) ? item.length + 1 : 1), 0), 32);
      let items = property.flat();
      if (items.every((item) => ["string", "number", "boolean", "bigint"].includes(typeof item))) {
        spendCopy(items.reduce((total, item) => total + (typeof item === "string" && item.length > 20 ? item.length : 0), 0), 1);
        return items.map(asSafeString).toString();
      }
    }
    throw new Error(`Invalid property type for record: ${typeof property}. A MessagePack map with non-string keys can be decoded as a Map with mapsAsObjects: false`);
  }
  function readExtensionArray() {
    let data = read();
    if (!Array.isArray(data)) throw new Error("Extension content must be an array");
    return data;
  }
  function saveState(callback, sourceLength, loading) {
    let independent = betweenValues || loading;
    let nestedAllowance = 0;
    if (!independent) {
      if (!(sourceLength >= 0 && sourceLength < Infinity)) sourceLength = 0;
      nestedAllowance = Math.min(sourceLength, copyAllowance);
      spendCopy(sourceLength, 1);
    }
    if (currentUnpackr && currentUnpackr._onSaveState)
      currentUnpackr._onSaveState();
    let savedSrcEnd = srcEnd;
    let savedPosition = position;
    let savedStringPosition = stringPosition;
    let savedSrcStringStart = srcStringStart;
    let savedSrcStringEnd = srcStringEnd;
    let savedSrcString = srcString;
    let savedStrings = strings;
    let savedReferenceMap = referenceMap;
    let savedBundledStrings = bundledStrings;
    let savedBundlesEnd = bundlesEnd;
    let savedArrayAllocationBudget = arrayAllocationBudget;
    let savedSrc = src;
    if (betweenValues || !copiedSources.has(src)) {
      savedSrc = new Uint8Array(src.slice(0, srcEnd));
      copiedSources.add(savedSrc);
    }
    let savedStructures = currentStructures;
    let savedStructuresContents = currentStructures.slice(0, currentStructures.length);
    let savedPackr = currentUnpackr;
    let savedSequentialMode = sequentialMode;
    let savedFragmentEnd = fragmentEnd;
    let savedCopyAllowance = copyAllowance;
    let savedNestedDepth = nestedDepth;
    let savedBetweenValues = betweenValues;
    let savedExpansionBudget = expansionBudget;
    let savedCompiledKeysBudget = compiledKeysBudget;
    fragmentEnd = 0;
    nestedDepth = independent ? 0 : nestedDepth + 1;
    betweenValues = false;
    copyAllowance = nestedAllowance;
    try {
      return callback();
    } catch (error) {
      if (error && typeof error == "object")
        nestedUnpackErrors.add(error);
      throw error;
    } finally {
      if (independent) {
        expansionBudget = savedExpansionBudget;
        compiledKeysBudget = savedCompiledKeysBudget;
      }
      nestedDepth = savedNestedDepth;
      betweenValues = savedBetweenValues;
      copyAllowance = savedCopyAllowance;
      srcEnd = savedSrcEnd;
      position = savedPosition;
      stringPosition = savedStringPosition;
      srcStringStart = savedSrcStringStart;
      srcStringEnd = savedSrcStringEnd;
      srcString = savedSrcString;
      strings = savedStrings;
      referenceMap = savedReferenceMap;
      bundledStrings = savedBundledStrings;
      bundlesEnd = savedBundlesEnd;
      arrayAllocationBudget = savedArrayAllocationBudget;
      src = savedSrc;
      sequentialMode = savedSequentialMode;
      fragmentEnd = savedFragmentEnd;
      currentStructures = savedStructures;
      currentStructures.splice(0, currentStructures.length, ...savedStructuresContents);
      currentUnpackr = savedPackr;
      dataView = new DataView(src.buffer, src.byteOffset, src.byteLength);
    }
  }
  function clearSource() {
    src = null;
    referenceMap = null;
    currentStructures = null;
  }
  var decoder, src, srcEnd, position, EMPTY_ARRAY, strings, stringPosition, currentUnpackr, currentStructures, srcString, srcStringStart, srcStringEnd, bundledStrings, bundlesEnd, referenceMap, currentExtensions, dataView, arrayAllocationBudget, MAX_EXPANSION, MAX_COMPILED_KEYS_LENGTH, expansionBudget, copyAllowance, compiledKeysBudget, nestedDepth, betweenValues, fragmentEnd, defaultOptions, C1Type, C1, sequentialMode, inlineObjectReadThreshold, Unpackr, nestedUnpackErrors, validName, createSecondByteReader, readFixedString, readString8, readString16, readString32, fromCharCode, keyCache, recordDefinition, errors, typedArrays, glbl, TEMP_BUNDLE, copiedSources, builtinExtensions, mult10, defaultUnpackr, unpack, unpackMultiple, decode2, FLOAT32_OPTIONS, f32Array, u8Array;
  var init_unpack = __esm({
    "node_modules/msgpackr/unpack.js"() {
      try {
        decoder = new TextDecoder();
      } catch (error) {
      }
      position = 0;
      EMPTY_ARRAY = [];
      strings = EMPTY_ARRAY;
      stringPosition = 0;
      currentUnpackr = {};
      srcStringStart = 0;
      srcStringEnd = 0;
      bundlesEnd = 0;
      currentExtensions = [];
      MAX_EXPANSION = 67108864;
      MAX_COMPILED_KEYS_LENGTH = 1048576;
      expansionBudget = MAX_EXPANSION;
      copyAllowance = 0;
      compiledKeysBudget = MAX_COMPILED_KEYS_LENGTH;
      nestedDepth = 0;
      betweenValues = false;
      fragmentEnd = 0;
      defaultOptions = {
        useRecords: false,
        mapsAsObjects: true
      };
      C1Type = class {
      };
      C1 = new C1Type();
      C1.name = "MessagePack 0xC1";
      sequentialMode = false;
      inlineObjectReadThreshold = 2;
      Unpackr = class _Unpackr {
        constructor(options) {
          if (options) {
            if (options.useRecords === false && options.mapsAsObjects === void 0)
              options.mapsAsObjects = true;
            if (options.sequential && options.trusted !== false) {
              options.trusted = true;
              if (!options.structures && options.useRecords != false) {
                options.structures = [];
                if (!options.maxSharedStructures)
                  options.maxSharedStructures = 0;
              }
            }
            if (options.structures)
              options.structures.sharedLength = options.structures.length;
            else if (options.getStructures) {
              (options.structures = []).uninitialized = true;
              options.structures.sharedLength = 0;
            }
            if (options.int64AsNumber) {
              options.int64AsType = "number";
            }
          }
          Object.assign(this, options);
        }
        unpack(source, options) {
          if (src) {
            let start = 0, end = options;
            if (options && typeof options === "object") {
              start = options.start || 0;
              end = options.end;
            }
            let sourceLength = Math.max((end > 0 ? Math.min(end, source.byteLength) : source.byteLength) - start, 0);
            return saveState(() => {
              clearSource();
              try {
                return this ? this.unpack(source, options) : _Unpackr.prototype.unpack.call(defaultOptions, source, options);
              } catch (error) {
                if (error && typeof error == "object")
                  nestedUnpackErrors.add(error);
                throw error;
              }
            }, sourceLength);
          }
          if (!source.buffer && source.constructor === ArrayBuffer)
            source = typeof Buffer !== "undefined" ? Buffer.from(source) : new Uint8Array(source);
          if (typeof options === "object") {
            srcEnd = options.end || source.length;
            position = options.start || 0;
          } else {
            position = 0;
            srcEnd = options > -1 ? options : source.length;
          }
          if (srcEnd > source.length) srcEnd = source.length;
          if (!nestedDepth) {
            copyAllowance = srcEnd - position;
            expansionBudget = MAX_EXPANSION;
            compiledKeysBudget = MAX_COMPILED_KEYS_LENGTH;
          }
          stringPosition = 0;
          srcStringEnd = 0;
          srcString = null;
          strings = EMPTY_ARRAY;
          bundledStrings = null;
          bundlesEnd = 0;
          src = source;
          try {
            dataView = source.dataView || (source.dataView = new DataView(source.buffer, source.byteOffset, source.byteLength));
          } catch (error) {
            src = null;
            if (source instanceof Uint8Array)
              throw error;
            throw new Error("Source must be a Uint8Array or Buffer but was a " + (source && typeof source == "object" ? source.constructor.name : typeof source));
          }
          if (this instanceof _Unpackr) {
            currentUnpackr = this;
            if (this.structures) {
              currentStructures = this.structures;
              return checkedRead(options);
            } else if (!currentStructures || currentStructures.length > 0) {
              currentStructures = [];
            }
          } else {
            currentUnpackr = defaultOptions;
            if (!currentStructures || currentStructures.length > 0)
              currentStructures = [];
          }
          return checkedRead(options);
        }
        unpackMultiple(source, forEach) {
          if (src) {
            return saveState(() => {
              clearSource();
              try {
                return this ? this.unpackMultiple(source, forEach) : defaultUnpackr.unpackMultiple(source, forEach);
              } catch (error) {
                if (error && typeof error == "object")
                  nestedUnpackErrors.add(error);
                throw error;
              }
            }, source.byteLength);
          }
          let values, lastPosition = 0;
          try {
            sequentialMode = true;
            let size = source.length;
            let value = this ? this.unpack(source, size) : defaultUnpackr.unpack(source, size);
            if (forEach) {
              let end = position;
              betweenValues = src !== null;
              if (forEach(value, lastPosition, end) === false) return;
              while (end < size) {
                lastPosition = end;
                betweenValues = false;
                value = checkedRead();
                end = position;
                betweenValues = src !== null;
                if (forEach(value, lastPosition, end) === false) {
                  return;
                }
              }
            } else {
              values = [value];
              while (position < size) {
                lastPosition = position;
                values.push(checkedRead());
              }
              return values;
            }
          } catch (error) {
            if (error && typeof error == "object") {
              error.lastPosition = lastPosition;
              error.values = values;
            }
            throw error;
          } finally {
            sequentialMode = false;
            betweenValues = false;
            clearSource();
          }
        }
        _mergeStructures(loadedStructures, existingStructures) {
          if (this._onLoadedStructures)
            loadedStructures = this._onLoadedStructures(loadedStructures);
          loadedStructures = loadedStructures || [];
          if (Object.isFrozen(loadedStructures))
            loadedStructures = loadedStructures.map((structure) => structure.slice(0));
          for (let i = 0, l = loadedStructures.length; i < l; i++) {
            let structure = loadedStructures[i];
            if (structure) {
              structure.isShared = true;
              if (i >= 32)
                structure.highByte = i - 32 >> 5;
            }
          }
          loadedStructures.sharedLength = loadedStructures.length;
          for (let id in existingStructures || []) {
            if (id >= 0) {
              let structure = loadedStructures[id];
              let existing = existingStructures[id];
              if (existing) {
                if (structure)
                  (loadedStructures.restoreStructures || (loadedStructures.restoreStructures = []))[id] = structure;
                loadedStructures[id] = existing;
              }
            }
          }
          return this.structures = loadedStructures;
        }
        decode(source, options) {
          return this.unpack(source, options);
        }
      };
      nestedUnpackErrors = /* @__PURE__ */ new WeakSet();
      validName = /^[a-zA-Z_$][a-zA-Z\d_$]*$/;
      createSecondByteReader = (firstId, read0) => {
        return function() {
          let highByte = src[position++];
          if (highByte === 0)
            return read0();
          let id = firstId < 32 ? -(firstId + (highByte << 5)) : firstId + (highByte << 5);
          let structure = currentStructures[id] || loadStructures()[id];
          if (!structure) {
            throw new Error("Record id is not defined for " + id);
          }
          if (!structure.read)
            structure.read = createStructureReader(structure, firstId);
          return structure.read();
        };
      };
      readFixedString = readStringJS;
      readString8 = readStringJS;
      readString16 = readStringJS;
      readString32 = readStringJS;
      fromCharCode = String.fromCharCode;
      keyCache = new Array(4096);
      recordDefinition = (id, highByte) => {
        let keys = readExtensionArray();
        spendCopy(keys.length, 32);
        let structure = keys.map(asSafeString);
        let firstByte = id;
        if (highByte !== void 0) {
          id = id < 32 ? -((highByte << 5) + id) : (highByte << 5) + id;
          structure.highByte = highByte;
        }
        let existingStructure = currentStructures[id];
        if (sequentialMode || existingStructure && existingStructure.isShared) {
          let restore = currentStructures.restoreStructures || (currentStructures.restoreStructures = []);
          if (!(id in restore))
            restore[id] = existingStructure;
        }
        currentStructures[id] = structure;
        structure.read = createStructureReader(structure, firstByte);
        return (structure.read0 || structure.read)();
      };
      currentExtensions[0] = () => {
      };
      currentExtensions[0].noBuffer = true;
      currentExtensions[66] = (data) => {
        let headLength = data.byteLength % 8 || 8;
        let head = BigInt(data[0] & 128 ? data[0] - 256 : data[0]);
        for (let i = 1; i < headLength; i++) {
          head <<= BigInt(8);
          head += BigInt(data[i]);
        }
        if (data.byteLength !== headLength) {
          let view2 = new DataView(data.buffer, data.byteOffset, data.byteLength);
          let decode3 = (start, end) => {
            let length = end - start;
            if (length <= 40) {
              let out = view2.getBigUint64(start);
              for (let i = start + 8; i < end; i += 8) {
                out <<= BigInt(64);
                out |= view2.getBigUint64(i);
              }
              return out;
            }
            let middle = start + (length >> 4 << 3);
            let left = decode3(start, middle);
            let right = decode3(middle, end);
            return left << BigInt((end - middle) * 8) | right;
          };
          head = head << BigInt((view2.byteLength - headLength) * 8) | decode3(headLength, view2.byteLength);
        }
        return head;
      };
      errors = {
        Error,
        EvalError,
        RangeError,
        ReferenceError,
        SyntaxError,
        TypeError,
        URIError,
        AggregateError: typeof AggregateError === "function" ? AggregateError : null
      };
      currentExtensions[101] = () => {
        let [name, message, cause, aggregated] = readExtensionArray();
        message = message !== null && typeof message === "object" ? "[object Object]" : scalar(message);
        if (name === "AggregateError" && errors.AggregateError) {
          let error = new errors.AggregateError([], message, { cause });
          if (aggregated) error.errors = aggregated;
          return error;
        }
        if (typeof name !== "string" || !errors[name]) {
          let error = Error(message, { cause });
          if (name === null || typeof name !== "object") error.name = scalar(name);
          return error;
        }
        return errors[name](message, { cause });
      };
      currentExtensions[105] = (data) => {
        if (currentUnpackr.structuredClone === false) throw new Error("Structured clone extension is disabled");
        let id = dataView.getUint32(position - 4);
        if (!referenceMap)
          referenceMap = /* @__PURE__ */ new Map();
        let token = src[position];
        let target2;
        if (token >= 144 && token < 160 || token == 220 || token == 221)
          target2 = [];
        else if (token >= 128 && token < 144 || token == 222 || token == 223)
          target2 = /* @__PURE__ */ new Map();
        else if ((token >= 212 && token <= 216 || token >= 199 && token <= 201) && src[position + (token >= 212 ? 1 : token === 199 ? 2 : token === 200 ? 3 : 5)] === 115)
          target2 = /* @__PURE__ */ new Set();
        else
          target2 = {};
        let refEntry = { target: target2 };
        referenceMap.set(id, refEntry);
        let targetProperties = read();
        if (!refEntry.used) {
          return refEntry.target = targetProperties;
        } else {
          if (targetProperties !== null && typeof targetProperties === "object") {
            spendCopy(Array.isArray(targetProperties) ? targetProperties.length : Object.keys(targetProperties).length, 64);
            Object.assign(target2, targetProperties);
          }
        }
        if (target2 instanceof Map)
          for (let [k, v] of targetProperties.entries()) target2.set(k, v);
        if (target2 instanceof Set)
          for (let i of Array.from(targetProperties)) target2.add(i);
        return target2;
      };
      currentExtensions[112] = (data) => {
        if (currentUnpackr.structuredClone === false) throw new Error("Structured clone extension is disabled");
        let id = dataView.getUint32(position - 4);
        let refEntry = referenceMap.get(id);
        refEntry.used = true;
        return refEntry.target;
      };
      currentExtensions[115] = () => {
        let values = readExtensionArray();
        spendCopy(values.length, 32);
        return new Set(values);
      };
      typedArrays = ["Int8", "Uint8", "Uint8Clamped", "Int16", "Uint16", "Int32", "Uint32", "Float32", "Float64", "BigInt64", "BigUint64"].map((type2) => type2 + "Array");
      glbl = typeof globalThis === "object" ? globalThis : window;
      currentExtensions[116] = (data) => {
        let typeCode = data[0];
        let buffer2 = Uint8Array.prototype.slice.call(data, 1).buffer;
        let typedArrayName = typedArrays[typeCode];
        if (!typedArrayName) {
          if (typeCode === 16) return buffer2;
          if (typeCode === 17) return new DataView(buffer2);
          throw new Error("Could not find typed array for code " + typeCode);
        }
        return new glbl[typedArrayName](buffer2);
      };
      currentExtensions[120] = () => {
        let [source, flags] = readExtensionArray();
        if (typeof source === "string") spendCopy(source.length, 1);
        return new RegExp(scalar(source), scalar(flags));
      };
      TEMP_BUNDLE = [];
      currentExtensions[98] = (data) => {
        let dataSize = (data[0] << 24) + (data[1] << 16) + (data[2] << 8) + data[3];
        let dataPosition = position;
        position += dataSize - data.length;
        bundledStrings = TEMP_BUNDLE;
        bundledStrings = [readOnlyJSString(), readOnlyJSString()];
        bundledStrings.position0 = 0;
        bundledStrings.position1 = 0;
        bundledStrings.postBundlePosition = position;
        position = dataPosition;
        return read();
      };
      currentExtensions[255] = (data) => {
        if (data.length == 4)
          return new Date((data[0] * 16777216 + (data[1] << 16) + (data[2] << 8) + data[3]) * 1e3);
        else if (data.length == 8)
          return new Date(
            ((data[0] << 22) + (data[1] << 14) + (data[2] << 6) + (data[3] >> 2)) / 1e6 + ((data[3] & 3) * 4294967296 + data[4] * 16777216 + (data[5] << 16) + (data[6] << 8) + data[7]) * 1e3
          );
        else if (data.length == 12)
          return new Date(
            ((data[0] << 24) + (data[1] << 16) + (data[2] << 8) + data[3]) / 1e6 + ((data[4] & 128 ? -281474976710656 : 0) + data[6] * 1099511627776 + data[7] * 4294967296 + data[8] * 16777216 + (data[9] << 16) + (data[10] << 8) + data[11]) * 1e3
          );
        else
          return /* @__PURE__ */ new Date("invalid");
      };
      copiedSources = /* @__PURE__ */ new WeakSet();
      builtinExtensions = currentExtensions.slice(0);
      mult10 = new Array(147);
      for (let i = 0; i < 256; i++) {
        mult10[i] = +("1e" + Math.floor(45.15 - i * 0.30103));
      }
      defaultUnpackr = new Unpackr({ useRecords: false });
      unpack = defaultUnpackr.unpack;
      unpackMultiple = defaultUnpackr.unpackMultiple;
      decode2 = defaultUnpackr.unpack;
      FLOAT32_OPTIONS = {
        NEVER: 0,
        ALWAYS: 1,
        DECIMAL_ROUND: 3,
        DECIMAL_FIT: 4
      };
      f32Array = new Float32Array(1);
      u8Array = new Uint8Array(f32Array.buffer, 0, 4);
      Unpackr.SUPPORTS_STRUCT_HOOKS = true;
    }
  });

  // node_modules/msgpackr/pack.js
  function writeExtBuffer(typedArray, type2, allocateForWrite, encode3) {
    let length = typedArray.byteLength;
    if (length + 1 < 256) {
      var { target: target2, position: position3 } = allocateForWrite(4 + length);
      target2[position3++] = 199;
      target2[position3++] = length + 1;
    } else if (length + 1 < 65536) {
      var { target: target2, position: position3 } = allocateForWrite(5 + length);
      target2[position3++] = 200;
      target2[position3++] = length + 1 >> 8;
      target2[position3++] = length + 1 & 255;
    } else {
      var { target: target2, position: position3, targetView: targetView2 } = allocateForWrite(7 + length);
      target2[position3++] = 201;
      targetView2.setUint32(position3, length + 1);
      position3 += 4;
    }
    target2[position3++] = 116;
    target2[position3++] = type2;
    if (!typedArray.buffer) typedArray = new Uint8Array(typedArray);
    target2.set(new Uint8Array(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength), position3);
  }
  function writeBuffer(buffer2, allocateForWrite) {
    if (buffer2.BYTES_PER_ELEMENT !== 1)
      buffer2 = buffer2.buffer ? new Uint8Array(buffer2.buffer, buffer2.byteOffset, buffer2.byteLength) : new Uint8Array(buffer2);
    let length = buffer2.byteLength;
    var target2, position3;
    if (length < 256) {
      var { target: target2, position: position3 } = allocateForWrite(length + 2);
      target2[position3++] = 196;
      target2[position3++] = length;
    } else if (length < 65536) {
      var { target: target2, position: position3 } = allocateForWrite(length + 3);
      target2[position3++] = 197;
      target2[position3++] = length >> 8;
      target2[position3++] = length & 255;
    } else {
      var { target: target2, position: position3, targetView: targetView2 } = allocateForWrite(length + 5);
      target2[position3++] = 198;
      targetView2.setUint32(position3, length);
      position3 += 4;
    }
    target2.set(buffer2, position3);
  }
  function writeExtensionData(result, target2, position3, type2) {
    let length = result.length;
    switch (length) {
      case 1:
        target2[position3++] = 212;
        break;
      case 2:
        target2[position3++] = 213;
        break;
      case 4:
        target2[position3++] = 214;
        break;
      case 8:
        target2[position3++] = 215;
        break;
      case 16:
        target2[position3++] = 216;
        break;
      default:
        if (length < 256) {
          target2[position3++] = 199;
          target2[position3++] = length;
        } else if (length < 65536) {
          target2[position3++] = 200;
          target2[position3++] = length >> 8;
          target2[position3++] = length & 255;
        } else {
          target2[position3++] = 201;
          target2[position3++] = length >> 24;
          target2[position3++] = length >> 16 & 255;
          target2[position3++] = length >> 8 & 255;
          target2[position3++] = length & 255;
        }
    }
    target2[position3++] = type2;
    target2.set(result, position3);
    position3 += length;
    return position3;
  }
  function insertIds(serialized, idsToInsert) {
    let nextId;
    let distanceToMove = idsToInsert.length * 6;
    let lastEnd = serialized.length - distanceToMove;
    while (nextId = idsToInsert.pop()) {
      let offset = nextId.offset;
      let id = nextId.id;
      serialized.copyWithin(offset + distanceToMove, offset, lastEnd);
      distanceToMove -= 6;
      let position3 = offset + distanceToMove;
      serialized[position3++] = 214;
      serialized[position3++] = 105;
      serialized[position3++] = id >> 24;
      serialized[position3++] = id >> 16 & 255;
      serialized[position3++] = id >> 8 & 255;
      serialized[position3++] = id & 255;
      lastEnd = offset;
    }
    return serialized;
  }
  function writeBundles(start, pack2, incrementPosition) {
    if (bundledStrings2.length > 0) {
      targetView.setUint32(bundledStrings2.position + start, position2 + incrementPosition - bundledStrings2.position - start);
      bundledStrings2.stringsPosition = position2 - start;
      let writeStrings = bundledStrings2;
      bundledStrings2 = null;
      pack2(writeStrings[0]);
      pack2(writeStrings[1]);
    }
  }
  function prepareStructures(structures, packr) {
    structures.isCompatible = (existingStructures) => {
      let compatible = !existingStructures || (packr.lastNamedStructuresLength || 0) === existingStructures.length;
      if (!compatible)
        packr._mergeStructures(existingStructures);
      return compatible;
    };
    return structures;
  }
  var textEncoder2, extensions, extensionClasses, hasNodeBuffer, ByteArrayAllocate, ByteArray, MAX_BUFFER_SIZE, target, keysTarget, targetView, position2, safeEnd, bundledStrings2, packing, MAX_BUNDLE_SIZE, hasNonLatin, RECORD_SYMBOL, KEYS_SYMBOL, Packr, dateToJSON, builtInExtensionCount, defaultPackr, pack, encode2, NEVER, ALWAYS, DECIMAL_ROUND, DECIMAL_FIT, REUSE_BUFFER_MODE, RESET_BUFFER_MODE, RESERVE_START_SPACE;
  var init_pack = __esm({
    "node_modules/msgpackr/pack.js"() {
      init_unpack();
      init_unpack();
      init_unpack();
      try {
        textEncoder2 = new TextEncoder();
      } catch (error) {
      }
      hasNodeBuffer = typeof Buffer !== "undefined";
      ByteArrayAllocate = hasNodeBuffer ? function(length) {
        return Buffer.allocUnsafeSlow(length);
      } : Uint8Array;
      ByteArray = hasNodeBuffer ? Buffer : Uint8Array;
      MAX_BUFFER_SIZE = hasNodeBuffer ? 4294967296 : 2144337920;
      position2 = 0;
      bundledStrings2 = null;
      packing = false;
      MAX_BUNDLE_SIZE = 21760;
      hasNonLatin = /[\u0080-\uFFFF]/;
      RECORD_SYMBOL = Symbol("record-id");
      KEYS_SYMBOL = Symbol("keys");
      Packr = class extends Unpackr {
        constructor(options) {
          super(options);
          this.offset = 0;
          let typeBuffer;
          let start;
          let hasSharedUpdate;
          let structures;
          let referenceMap2;
          let encodeUtf8 = ByteArray.prototype.utf8Write ? function(string2, position3) {
            return target.utf8Write(string2, position3, target.byteLength - position3);
          } : textEncoder2 && textEncoder2.encodeInto ? function(string2, position3) {
            return textEncoder2.encodeInto(string2, target.subarray(position3)).written;
          } : false;
          let packr = this;
          if (!options)
            options = {};
          let isSequential = options && options.sequential;
          let hasSharedStructures = options.structures || options.saveStructures;
          let maxSharedStructures = options.maxSharedStructures;
          if (maxSharedStructures == null)
            maxSharedStructures = hasSharedStructures ? 32 : 0;
          if (maxSharedStructures > 8160)
            throw new Error("Maximum maxSharedStructure is 8160");
          if (options.structuredClone && options.moreTypes == void 0) {
            this.moreTypes = true;
          }
          let maxOwnStructures = options.maxOwnStructures;
          if (maxOwnStructures == null)
            maxOwnStructures = hasSharedStructures ? 32 : 64;
          if (!this.structures && options.useRecords != false)
            this.structures = [];
          let useTwoByteRecords = maxSharedStructures > 32 || maxOwnStructures + maxSharedStructures > 64;
          let sharedLimitId = maxSharedStructures + 64;
          let maxStructureId = maxSharedStructures + maxOwnStructures + 64;
          if (maxStructureId > 8256) {
            throw new Error("Maximum maxSharedStructure + maxOwnStructure is 8192");
          }
          let recordIdsToRemove = [];
          let transitionsCount = 0;
          let serializationsSinceTransitionRebuild = 0;
          let instancePacking = false;
          let reentrantDepth = 0;
          let pendingNestedStructures = null;
          this.pack = this.encode = function(value, encodeOptions) {
            if (packing) {
              return saveState2(value, encodeOptions);
            }
            if (!target) {
              target = new ByteArrayAllocate(8192);
              targetView = target.dataView || (target.dataView = new DataView(target.buffer, 0, 8192));
              position2 = 0;
            }
            safeEnd = target.length - 10;
            if (safeEnd - position2 < 2048) {
              target = new ByteArrayAllocate(target.length);
              targetView = target.dataView || (target.dataView = new DataView(target.buffer, 0, target.length));
              safeEnd = target.length - 10;
              position2 = 0;
            } else
              position2 = position2 + 7 & 2147483640;
            start = position2;
            if (encodeOptions & RESERVE_START_SPACE) position2 += encodeOptions & 255;
            referenceMap2 = packr.structuredClone ? /* @__PURE__ */ new Map() : null;
            if (packr.bundleStrings && typeof value !== "string") {
              bundledStrings2 = [];
              bundledStrings2.size = Infinity;
            } else
              bundledStrings2 = null;
            structures = packr.structures;
            if (structures) {
              if (structures.uninitialized)
                structures = packr._mergeStructures(packr.getStructures());
              let sharedLength = structures.sharedLength || 0;
              if (sharedLength > maxSharedStructures) {
                throw new Error("Shared structures is larger than maximum shared structures, try increasing maxSharedStructures to " + structures.sharedLength);
              }
              if (!structures.transitions) {
                rebuildTransitions(reentrantDepth && packr.saveStructures ? Math.min(sharedLength, packr.lastNamedStructuresLength || 0) : sharedLength);
                if (!reentrantDepth)
                  packr.lastNamedStructuresLength = sharedLength;
              }
              if (!isSequential || !(structures.nextId >= sharedLength + 64)) {
                structures.nextId = sharedLength + 64;
              }
            }
            if (hasSharedUpdate)
              hasSharedUpdate = false;
            if (!reentrantDepth && pendingNestedStructures)
              pendingNestedStructures = null;
            let encodingError;
            packing = true;
            instancePacking = true;
            try {
              if (packr._writeStruct && !(reentrantDepth && packr.saveStructures) && value && typeof value === "object") {
                if (value.constructor === Object) writeStruct(value);
                else if (value.constructor !== Map && !Array.isArray(value) && !extensionClasses.some((extClass) => value instanceof extClass)) {
                  writeStruct(packr.useToJSON !== false && value.toJSON ? value.toJSON() : value);
                } else pack2(value);
              } else
                pack2(value);
              let lastBundle = bundledStrings2;
              if (bundledStrings2)
                writeBundles(start, pack2, 0);
              if (referenceMap2 && referenceMap2.idsToInsert) {
                let idsToInsert = referenceMap2.idsToInsert.sort((a, b) => a.offset > b.offset ? 1 : -1);
                let i = idsToInsert.length;
                let incrementPosition = -1;
                while (lastBundle && i > 0) {
                  let insertionPoint = idsToInsert[--i].offset + start;
                  if (insertionPoint < lastBundle.stringsPosition + start && incrementPosition === -1)
                    incrementPosition = 0;
                  if (insertionPoint > lastBundle.position + start) {
                    if (incrementPosition >= 0)
                      incrementPosition += 6;
                  } else {
                    if (incrementPosition >= 0) {
                      targetView.setUint32(
                        lastBundle.position + start,
                        targetView.getUint32(lastBundle.position + start) + incrementPosition
                      );
                      incrementPosition = -1;
                    }
                    lastBundle = lastBundle.previous;
                    i++;
                  }
                }
                if (incrementPosition >= 0 && lastBundle) {
                  targetView.setUint32(
                    lastBundle.position + start,
                    targetView.getUint32(lastBundle.position + start) + incrementPosition
                  );
                }
                position2 += idsToInsert.length * 6;
                if (position2 > safeEnd)
                  makeRoom(position2);
                packr.offset = position2;
                let serialized = insertIds(target.subarray(start, position2), idsToInsert);
                referenceMap2 = null;
                return serialized;
              }
              packr.offset = position2;
              if (encodeOptions & REUSE_BUFFER_MODE) {
                target.start = start;
                target.end = position2;
                return target;
              }
              return target.subarray(start, position2);
            } catch (error) {
              encodingError = error;
              throw error;
            } finally {
              instancePacking = false;
              if (structures) {
                resetStructures();
                if (pendingNestedStructures && !reentrantDepth) {
                  let toPromote = pendingNestedStructures;
                  pendingNestedStructures = null;
                  if (!encodingError && packr.saveStructures) {
                    let sharedLength = structures.sharedLength || 0;
                    if (!structures.transitions)
                      rebuildTransitions(sharedLength);
                    for (let i = 0, l = toPromote.length; i < l && sharedLength < maxSharedStructures; i++) {
                      let keys = toPromote[i];
                      let nextTransition, transition = structures.transitions;
                      for (let j = 0, kl = keys.length; j < kl; j++) {
                        let key = keys[j];
                        nextTransition = transition[key];
                        if (!nextTransition)
                          nextTransition = transition[key] = /* @__PURE__ */ Object.create(null);
                        transition = nextTransition;
                      }
                      if (!transition[RECORD_SYMBOL]) {
                        let recordId = sharedLength + 64;
                        keys.highByte = recordId >= 96 && useTwoByteRecords ? recordId - 96 >> 5 : -1;
                        keys.isShared = true;
                        transition[RECORD_SYMBOL] = recordId;
                        transition[KEYS_SYMBOL] = keys;
                        structures[sharedLength++] = keys;
                        structures.sharedLength = sharedLength;
                        hasSharedUpdate = true;
                      }
                    }
                    if (!isSequential || !(structures.nextId >= sharedLength + 64))
                      structures.nextId = sharedLength + 64;
                  }
                }
                if (hasSharedUpdate && !reentrantDepth && packr.saveStructures) {
                  let sharedLength = structures.sharedLength || 0;
                  let returnBuffer = target.subarray(start, position2);
                  if (!encodingError) {
                    let saveSucceeded = false;
                    try {
                      let newSharedData = (packr._prepareStructures || prepareStructures)(structures, packr);
                      if (packr.saveStructures(newSharedData, newSharedData.isCompatible) === false) {
                        structures.uninitialized = true;
                        saveSucceeded = true;
                        packing = false;
                        return packr.pack(value, encodeOptions);
                      }
                      saveSucceeded = true;
                    } finally {
                      packing = false;
                      if (!saveSucceeded) {
                        structures = packr.structures;
                        if (packr.getStructures)
                          structures.uninitialized = true;
                        structures.length = structures.sharedLength = packr.lastNamedStructuresLength || 0;
                        structures.transitions = null;
                      }
                    }
                    packr.lastNamedStructuresLength = sharedLength;
                    if (target.length > 1073741824) target = null;
                    return returnBuffer;
                  }
                  if (packr.getStructures)
                    structures.uninitialized = true;
                  structures.length = structures.sharedLength = packr.lastNamedStructuresLength || 0;
                  structures.transitions = null;
                }
              }
              packing = false;
              if (target.length > 1073741824) target = null;
              if (encodeOptions & RESET_BUFFER_MODE)
                position2 = start;
            }
          };
          const rebuildTransitions = (sharedLength) => {
            structures.transitions = /* @__PURE__ */ Object.create(null);
            for (let i = 0; i < sharedLength; i++) {
              let keys = structures[i];
              if (!keys)
                continue;
              let nextTransition, transition = structures.transitions;
              for (let j = 0, l = keys.length; j < l; j++) {
                let key = keys[j];
                nextTransition = transition[key];
                if (!nextTransition) {
                  nextTransition = transition[key] = /* @__PURE__ */ Object.create(null);
                }
                transition = nextTransition;
              }
              transition[RECORD_SYMBOL] = i + 64;
            }
          };
          const saveState2 = (value, encodeOptions) => {
            let savedTarget = target;
            let savedTargetView = targetView;
            let savedPosition = position2;
            let savedSafeEnd = safeEnd;
            let savedBundledStrings = bundledStrings2;
            let savedStart = start;
            let savedReferenceMap = referenceMap2;
            let savedHasSharedUpdate = hasSharedUpdate;
            let wasInstancePacking = instancePacking;
            let savedStructures, savedTransitions, savedNextId, savedNextOwnId, savedRecordIdsToRemove, savedRecordIds, savedOwnStructures, savedSharedLength, savedLastNamedLength, savedUnsavedShared, savedTransitionsCount, savedPendingNestedLen;
            let nestedSucceeded = false;
            if (wasInstancePacking) {
              savedPendingNestedLen = pendingNestedStructures ? pendingNestedStructures.length : 0;
              reentrantDepth++;
            }
            try {
              if (wasInstancePacking && structures) {
                savedStructures = structures;
                savedTransitions = structures.transitions;
                savedNextId = structures.nextId;
                savedNextOwnId = structures.nextOwnId;
                savedLastNamedLength = packr.lastNamedStructuresLength;
                savedSharedLength = structures.sharedLength || 0;
                savedOwnStructures = structures.slice(savedSharedLength);
                savedRecordIdsToRemove = recordIdsToRemove;
                savedRecordIds = [];
                for (let i = 0, l = recordIdsToRemove.length; i < l; i++) {
                  let transition = recordIdsToRemove[i];
                  let recordId = transition[RECORD_SYMBOL];
                  savedRecordIds[i] = recordId;
                  transition[RECORD_SYMBOL] = 0;
                  if (recordId >= savedSharedLength + 64 && transition[KEYS_SYMBOL])
                    savedOwnStructures[recordId - savedSharedLength - 64] = transition[KEYS_SYMBOL];
                }
                recordIdsToRemove = [];
                if (savedHasSharedUpdate && packr.saveStructures && savedTransitions) {
                  savedUnsavedShared = [];
                  for (let i = savedLastNamedLength || 0; i < savedSharedLength; i++) {
                    let keys = structures[i];
                    if (!keys)
                      continue;
                    let transition = savedTransitions;
                    for (let j = 0, l = keys.length; j < l && transition; j++) {
                      transition = transition[keys[j]];
                    }
                    if (transition && transition[RECORD_SYMBOL] === i + 64) {
                      savedUnsavedShared.push(transition, i + 64, transition[KEYS_SYMBOL]);
                      transition[RECORD_SYMBOL] = 0;
                      transition[KEYS_SYMBOL] = null;
                    }
                  }
                }
                structures.length = savedSharedLength;
                structures.nextId = savedSharedLength + 64;
                structures.nextOwnId = void 0;
                savedTransitionsCount = transitionsCount;
                transitionsCount = 0;
              }
              target = null;
              packing = false;
              instancePacking = false;
              let result = packr.pack(value, encodeOptions);
              nestedSucceeded = true;
              return result;
            } finally {
              if (!nestedSucceeded && wasInstancePacking && pendingNestedStructures)
                pendingNestedStructures.length = savedPendingNestedLen;
              packing = true;
              instancePacking = wasInstancePacking;
              target = savedTarget;
              targetView = savedTargetView;
              position2 = savedPosition;
              safeEnd = savedSafeEnd;
              bundledStrings2 = savedBundledStrings;
              start = savedStart;
              referenceMap2 = savedReferenceMap;
              if (wasInstancePacking) {
                reentrantDepth--;
                hasSharedUpdate = savedHasSharedUpdate || hasSharedUpdate;
                structures = packr.structures;
                if (structures && savedOwnStructures) {
                  if (recordIdsToRemove !== savedRecordIdsToRemove) {
                    for (let i = 0, l = recordIdsToRemove.length; i < l; i++) {
                      recordIdsToRemove[i][RECORD_SYMBOL] = 0;
                    }
                  }
                  let currentSharedLength = structures.sharedLength || 0;
                  if (structures !== savedStructures) {
                    if (savedHasSharedUpdate || savedOwnStructures.length > 0) {
                      for (let i = 0; i < savedSharedLength; i++) {
                        if (savedStructures[i] !== void 0)
                          structures[i] = savedStructures[i];
                      }
                      currentSharedLength = structures.sharedLength = structures.length = savedSharedLength;
                      packr.lastNamedStructuresLength = savedLastNamedLength;
                    } else if (!reentrantDepth && !hasSharedUpdate) {
                      packr.lastNamedStructuresLength = currentSharedLength;
                    }
                  }
                  structures.length = Math.max(currentSharedLength, savedSharedLength + savedOwnStructures.length);
                  for (let i = Math.max(0, currentSharedLength - savedSharedLength), l = savedOwnStructures.length; i < l; i++) {
                    if (savedOwnStructures[i] !== void 0)
                      structures[savedSharedLength + i] = savedOwnStructures[i];
                  }
                  if (structures.transitions !== savedTransitions || structures !== savedStructures) {
                    if (structures === savedStructures && !structures.transitions && currentSharedLength === savedSharedLength) {
                      structures.transitions = savedTransitions;
                    } else {
                      rebuildTransitions(reentrantDepth && packr.saveStructures ? Math.min(currentSharedLength, packr.lastNamedStructuresLength || 0) : currentSharedLength);
                      savedUnsavedShared = null;
                      savedRecordIdsToRemove = [];
                      savedRecordIds = [];
                      for (let i = Math.max(0, currentSharedLength - savedSharedLength), l = savedOwnStructures.length; i < l; i++) {
                        let keys = savedOwnStructures[i];
                        if (!keys)
                          continue;
                        let nextTransition, transition = structures.transitions;
                        for (let j = 0, kl = keys.length; j < kl; j++) {
                          let key = keys[j];
                          nextTransition = transition[key];
                          if (!nextTransition)
                            nextTransition = transition[key] = /* @__PURE__ */ Object.create(null);
                          transition = nextTransition;
                        }
                        if (!transition[RECORD_SYMBOL]) {
                          savedRecordIdsToRemove.push(transition);
                          savedRecordIds.push(savedSharedLength + i + 64);
                        }
                      }
                    }
                  }
                  if (savedUnsavedShared) {
                    for (let i = 0, l = savedUnsavedShared.length; i < l; i += 3) {
                      savedUnsavedShared[i][RECORD_SYMBOL] = savedUnsavedShared[i + 1];
                      savedUnsavedShared[i][KEYS_SYMBOL] = savedUnsavedShared[i + 2];
                    }
                  }
                  recordIdsToRemove = savedRecordIdsToRemove;
                  for (let i = 0, l = savedRecordIds.length; i < l; i++) {
                    if (!recordIdsToRemove[i][RECORD_SYMBOL])
                      recordIdsToRemove[i][RECORD_SYMBOL] = savedRecordIds[i];
                  }
                  structures.nextId = !(savedNextId >= currentSharedLength + 64) ? currentSharedLength + 64 : savedNextId;
                  structures.nextOwnId = savedNextOwnId;
                  if (savedTransitionsCount !== void 0)
                    transitionsCount += savedTransitionsCount;
                }
              } else {
                hasSharedUpdate = savedHasSharedUpdate;
              }
            }
          };
          const resetStructures = () => {
            if (serializationsSinceTransitionRebuild < 10)
              serializationsSinceTransitionRebuild++;
            let sharedLength = structures.sharedLength || 0;
            if (structures.length > sharedLength && !isSequential)
              structures.length = sharedLength;
            if (transitionsCount > 1e4 && !reentrantDepth) {
              structures.transitions = null;
              serializationsSinceTransitionRebuild = 0;
              transitionsCount = 0;
              if (recordIdsToRemove.length > 0)
                recordIdsToRemove = [];
            } else if (recordIdsToRemove.length > 0 && !isSequential) {
              for (let i = 0, l = recordIdsToRemove.length; i < l; i++) {
                recordIdsToRemove[i][RECORD_SYMBOL] = 0;
              }
              recordIdsToRemove = [];
            }
          };
          const packArray = (value) => {
            var length = value.length;
            if (length < 16) {
              target[position2++] = 144 | length;
            } else if (length < 65536) {
              target[position2++] = 220;
              target[position2++] = length >> 8;
              target[position2++] = length & 255;
            } else {
              target[position2++] = 221;
              targetView.setUint32(position2, length);
              position2 += 4;
            }
            for (let i = 0; i < length; i++) {
              pack2(value[i]);
            }
          };
          const pack2 = (value) => {
            if (position2 > safeEnd)
              target = makeRoom(position2);
            var type2 = typeof value;
            var length;
            if (type2 === "string") {
              let strLength = value.length;
              if (bundledStrings2 && strLength >= 4 && strLength < 4096) {
                if ((bundledStrings2.size += strLength) > MAX_BUNDLE_SIZE) {
                  let extStart;
                  let maxBytes2 = (bundledStrings2[0] ? bundledStrings2[0].length * 3 + bundledStrings2[1].length : 0) + 10;
                  if (position2 + maxBytes2 > safeEnd)
                    target = makeRoom(position2 + maxBytes2);
                  let lastBundle;
                  if (bundledStrings2.position) {
                    lastBundle = bundledStrings2;
                    target[position2] = 200;
                    position2 += 3;
                    target[position2++] = 98;
                    extStart = position2 - start;
                    position2 += 4;
                    writeBundles(start, pack2, 0);
                    targetView.setUint16(extStart + start - 3, position2 - start - extStart);
                  } else {
                    target[position2++] = 214;
                    target[position2++] = 98;
                    extStart = position2 - start;
                    position2 += 4;
                  }
                  bundledStrings2 = ["", ""];
                  bundledStrings2.previous = lastBundle;
                  bundledStrings2.size = 0;
                  bundledStrings2.position = extStart;
                }
                let twoByte = hasNonLatin.test(value);
                bundledStrings2[twoByte ? 0 : 1] += value;
                target[position2++] = 193;
                pack2(twoByte ? -strLength : strLength);
                return;
              }
              let headerSize;
              if (strLength < 32) {
                headerSize = 1;
              } else if (strLength < 256) {
                headerSize = 2;
              } else if (strLength < 65536) {
                headerSize = 3;
              } else {
                headerSize = 5;
              }
              let maxBytes = strLength * 3;
              if (position2 + maxBytes > safeEnd)
                target = makeRoom(position2 + maxBytes);
              if (strLength < 64 || !encodeUtf8) {
                let i, c1, c2, strPosition = position2 + headerSize;
                for (i = 0; i < strLength; i++) {
                  c1 = value.charCodeAt(i);
                  if (c1 < 128) {
                    target[strPosition++] = c1;
                  } else if (c1 < 2048) {
                    target[strPosition++] = c1 >> 6 | 192;
                    target[strPosition++] = c1 & 63 | 128;
                  } else if ((c1 & 64512) === 55296 && ((c2 = value.charCodeAt(i + 1)) & 64512) === 56320) {
                    c1 = 65536 + ((c1 & 1023) << 10) + (c2 & 1023);
                    i++;
                    target[strPosition++] = c1 >> 18 | 240;
                    target[strPosition++] = c1 >> 12 & 63 | 128;
                    target[strPosition++] = c1 >> 6 & 63 | 128;
                    target[strPosition++] = c1 & 63 | 128;
                  } else if ((c1 & 63488) === 55296) {
                    target[strPosition++] = 239;
                    target[strPosition++] = 191;
                    target[strPosition++] = 189;
                  } else {
                    target[strPosition++] = c1 >> 12 | 224;
                    target[strPosition++] = c1 >> 6 & 63 | 128;
                    target[strPosition++] = c1 & 63 | 128;
                  }
                }
                length = strPosition - position2 - headerSize;
              } else {
                length = encodeUtf8(value, position2 + headerSize);
              }
              if (length < 32) {
                target[position2++] = 160 | length;
              } else if (length < 256) {
                if (headerSize < 2) {
                  target.copyWithin(position2 + 2, position2 + 1, position2 + 1 + length);
                }
                target[position2++] = 217;
                target[position2++] = length;
              } else if (length < 65536) {
                if (headerSize < 3) {
                  target.copyWithin(position2 + 3, position2 + 2, position2 + 2 + length);
                }
                target[position2++] = 218;
                target[position2++] = length >> 8;
                target[position2++] = length & 255;
              } else {
                if (headerSize < 5) {
                  target.copyWithin(position2 + 5, position2 + 3, position2 + 3 + length);
                }
                target[position2++] = 219;
                targetView.setUint32(position2, length);
                position2 += 4;
              }
              position2 += length;
            } else if (type2 === "number") {
              if (value >>> 0 === value) {
                if (value < 32 || value < 128 && this.useRecords === false || value < 64 && !this._writeStruct) {
                  target[position2++] = value;
                } else if (value < 256) {
                  target[position2++] = 204;
                  target[position2++] = value;
                } else if (value < 65536) {
                  target[position2++] = 205;
                  target[position2++] = value >> 8;
                  target[position2++] = value & 255;
                } else {
                  target[position2++] = 206;
                  targetView.setUint32(position2, value);
                  position2 += 4;
                }
              } else if (value >> 0 === value) {
                if (value >= -32) {
                  target[position2++] = 256 + value;
                } else if (value >= -128) {
                  target[position2++] = 208;
                  target[position2++] = value + 256;
                } else if (value >= -32768) {
                  target[position2++] = 209;
                  targetView.setInt16(position2, value);
                  position2 += 2;
                } else {
                  target[position2++] = 210;
                  targetView.setInt32(position2, value);
                  position2 += 4;
                }
              } else {
                let useFloat32;
                if ((useFloat32 = this.useFloat32) > 0 && value < 4294967296 && value >= -2147483648) {
                  target[position2++] = 202;
                  targetView.setFloat32(position2, value);
                  let xShifted;
                  if (useFloat32 < 4 || // this checks for rounding of numbers that were encoded in 32-bit float to nearest significant decimal digit that could be preserved
                  (xShifted = value * mult10[(target[position2] & 127) << 1 | target[position2 + 1] >> 7]) >> 0 === xShifted) {
                    position2 += 4;
                    return;
                  } else
                    position2--;
                }
                target[position2++] = 203;
                targetView.setFloat64(position2, value);
                position2 += 8;
              }
            } else if (type2 === "object" || type2 === "function") {
              if (!value)
                target[position2++] = 192;
              else {
                if (referenceMap2) {
                  let referee = referenceMap2.get(value);
                  if (referee) {
                    if (!referee.id) {
                      let idsToInsert = referenceMap2.idsToInsert || (referenceMap2.idsToInsert = []);
                      referee.id = idsToInsert.push(referee);
                    }
                    target[position2++] = 214;
                    target[position2++] = 112;
                    targetView.setUint32(position2, referee.id);
                    position2 += 4;
                    return;
                  } else
                    referenceMap2.set(value, { offset: position2 - start });
                }
                let constructor = value.constructor;
                if (constructor === Object) {
                  writeObject(value);
                } else if (constructor === Array) {
                  packArray(value);
                } else if (constructor === Map) {
                  if (this.mapAsEmptyObject) target[position2++] = 128;
                  else {
                    length = value.size;
                    if (length < 16) {
                      target[position2++] = 128 | length;
                    } else if (length < 65536) {
                      target[position2++] = 222;
                      target[position2++] = length >> 8;
                      target[position2++] = length & 255;
                    } else {
                      target[position2++] = 223;
                      targetView.setUint32(position2, length);
                      position2 += 4;
                    }
                    for (let [key, entryValue] of value) {
                      pack2(key);
                      pack2(entryValue);
                    }
                  }
                } else {
                  for (let i = 0, l = extensions.length; i < l; i++) {
                    let extensionClass = extensionClasses[i];
                    if (value instanceof extensionClass) {
                      if (value.constructor !== extensionClass && i >= l - builtInExtensionCount && packr.useToJSON !== false && value.toJSON !== void 0 && value.toJSON !== dateToJSON && !ArrayBuffer.isView(value)) {
                        break;
                      }
                      let extension = extensions[i];
                      if (extension.write) {
                        if (extension.type) {
                          target[position2++] = 212;
                          target[position2++] = extension.type;
                          target[position2++] = 0;
                        }
                        let writeResult = extension.write.call(this, value);
                        if (writeResult === value) {
                          if (Array.isArray(value)) {
                            packArray(value);
                          } else {
                            writeObject(value);
                          }
                        } else {
                          pack2(writeResult);
                        }
                        return;
                      }
                      let currentTarget = target;
                      let currentTargetView = targetView;
                      let currentPosition = position2;
                      let currentBundledStrings = bundledStrings2;
                      target = null;
                      let result;
                      try {
                        result = extension.pack.call(this, value, (size) => {
                          target = currentTarget;
                          currentTarget = null;
                          position2 += size;
                          if (position2 > safeEnd)
                            makeRoom(position2);
                          return {
                            target,
                            targetView,
                            position: position2 - size
                          };
                        }, pack2);
                      } finally {
                        if (currentTarget) {
                          target = currentTarget;
                          targetView = currentTargetView;
                          position2 = currentPosition;
                          bundledStrings2 = currentBundledStrings;
                          safeEnd = target.length - 10;
                        }
                      }
                      if (result) {
                        if (result.length + position2 > safeEnd)
                          makeRoom(result.length + position2);
                        position2 = writeExtensionData(result, target, position2, extension.type);
                      }
                      return;
                    }
                  }
                  if (Array.isArray(value)) {
                    packArray(value);
                  } else {
                    if (packr.useToJSON !== false && value.toJSON) {
                      const json = value.toJSON();
                      if (json !== value)
                        return pack2(json);
                    }
                    if (type2 === "function")
                      return pack2(this.writeFunction && this.writeFunction(value));
                    writeObject(value);
                  }
                }
              }
            } else if (type2 === "boolean") {
              target[position2++] = value ? 195 : 194;
            } else if (type2 === "bigint") {
              if (value < 9223372036854776e3 && value >= -9223372036854776e3) {
                target[position2++] = 211;
                targetView.setBigInt64(position2, value);
              } else if (value < 18446744073709552e3 && value > 0) {
                target[position2++] = 207;
                targetView.setBigUint64(position2, value);
              } else {
                if (this.largeBigIntToFloat) {
                  target[position2++] = 203;
                  targetView.setFloat64(position2, Number(value));
                } else if (this.largeBigIntToString) {
                  return pack2(value.toString());
                } else if (this.useBigIntExtension || this.moreTypes) {
                  let empty = value < 0 ? BigInt(-1) : BigInt(0);
                  let array;
                  if (value >> BigInt(65536) === empty) {
                    let mask = BigInt(18446744073709552e3) - BigInt(1);
                    let chunks = [];
                    while (true) {
                      chunks.push(value & mask);
                      if (value >> BigInt(63) === empty) break;
                      value >>= BigInt(64);
                    }
                    array = new Uint8Array(new BigUint64Array(chunks).buffer);
                    array.reverse();
                  } else {
                    let invert = value < 0;
                    let string2 = (invert ? ~value : value).toString(16);
                    if (string2.length % 2) {
                      string2 = "0" + string2;
                    } else if (parseInt(string2.charAt(0), 16) >= 8) {
                      string2 = "00" + string2;
                    }
                    if (hasNodeBuffer) {
                      array = Buffer.from(string2, "hex");
                    } else {
                      array = new Uint8Array(string2.length / 2);
                      for (let i = 0; i < array.length; i++) {
                        array[i] = parseInt(string2.slice(i * 2, i * 2 + 2), 16);
                      }
                    }
                    if (invert) {
                      for (let i = 0; i < array.length; i++) array[i] = ~array[i];
                    }
                  }
                  if (array.length + position2 > safeEnd)
                    makeRoom(array.length + position2);
                  position2 = writeExtensionData(array, target, position2, 66);
                  return;
                } else {
                  throw new RangeError(value + " was too large to fit in MessagePack 64-bit integer format, use useBigIntExtension, or set largeBigIntToFloat to convert to float-64, or set largeBigIntToString to convert to string");
                }
              }
              position2 += 8;
            } else if (type2 === "undefined") {
              if (this.encodeUndefinedAsNil)
                target[position2++] = 192;
              else {
                target[position2++] = 212;
                target[position2++] = 0;
                target[position2++] = 0;
              }
            } else {
              throw new Error("Unknown type: " + type2);
            }
          };
          const writePlainObject = this.variableMapSize || this.coercibleKeyAsNumber || this.skipValues ? (object) => {
            let keys;
            if (this.skipValues) {
              keys = [];
              for (let key2 in object) {
                if ((typeof object.hasOwnProperty !== "function" || object.hasOwnProperty(key2)) && !this.skipValues.includes(object[key2]))
                  keys.push(key2);
              }
            } else {
              keys = Object.keys(object);
            }
            let length = keys.length;
            if (length < 16) {
              target[position2++] = 128 | length;
            } else if (length < 65536) {
              target[position2++] = 222;
              target[position2++] = length >> 8;
              target[position2++] = length & 255;
            } else {
              target[position2++] = 223;
              targetView.setUint32(position2, length);
              position2 += 4;
            }
            let key;
            if (this.coercibleKeyAsNumber) {
              for (let i = 0; i < length; i++) {
                key = keys[i];
                let num = Number(key);
                pack2(isNaN(num) ? key : num);
                pack2(object[key]);
              }
            } else {
              for (let i = 0; i < length; i++) {
                pack2(key = keys[i]);
                pack2(object[key]);
              }
            }
          } : (object) => {
            target[position2++] = 222;
            let objectOffset = position2 - start;
            position2 += 2;
            let size = 0;
            for (let key in object) {
              if (typeof object.hasOwnProperty !== "function" || object.hasOwnProperty(key)) {
                pack2(key);
                pack2(object[key]);
                size++;
              }
            }
            if (size > 65535) {
              throw new Error('Object is too large to serialize with fast 16-bit map size, use the "variableMapSize" option to serialize this object');
            }
            target[objectOffset++ + start] = size >> 8;
            target[objectOffset + start] = size & 255;
          };
          const writeRecord = this.useRecords === false ? writePlainObject : options.progressiveRecords && !useTwoByteRecords && maxOwnStructures > 0 ? (
            // this is about 2% faster for highly stable structures, since it only requires one for-in loop (but much more expensive when new structure needs to be written)
            (object) => {
              let nextTransition, transition = structures.transitions || (structures.transitions = /* @__PURE__ */ Object.create(null));
              let objectOffset = position2++ - start;
              let wroteKeys;
              for (let key in object) {
                if (typeof object.hasOwnProperty !== "function" || object.hasOwnProperty(key)) {
                  nextTransition = transition[key];
                  if (nextTransition)
                    transition = nextTransition;
                  else {
                    let keys = Object.keys(object);
                    let lastTransition = transition;
                    transition = structures.transitions;
                    let newTransitions = 0;
                    for (let i = 0, l = keys.length; i < l; i++) {
                      let key2 = keys[i];
                      nextTransition = transition[key2];
                      if (!nextTransition) {
                        nextTransition = transition[key2] = /* @__PURE__ */ Object.create(null);
                        newTransitions++;
                      }
                      transition = nextTransition;
                    }
                    if (objectOffset + start + 1 == position2) {
                      position2--;
                      newRecord(transition, keys, newTransitions);
                    } else
                      insertNewRecord(transition, keys, objectOffset, newTransitions);
                    wroteKeys = true;
                    transition = lastTransition[key];
                  }
                  pack2(object[key]);
                }
              }
              if (!wroteKeys) {
                let recordId = transition[RECORD_SYMBOL];
                if (recordId)
                  target[objectOffset + start] = recordId;
                else
                  insertNewRecord(transition, Object.keys(object), objectOffset, 0);
              }
            }
          ) : (object) => {
            let nextTransition, transition = structures.transitions || (structures.transitions = /* @__PURE__ */ Object.create(null));
            let newTransitions = 0;
            for (let key in object) if (typeof object.hasOwnProperty !== "function" || object.hasOwnProperty(key)) {
              nextTransition = transition[key];
              if (!nextTransition) {
                nextTransition = transition[key] = /* @__PURE__ */ Object.create(null);
                newTransitions++;
              }
              transition = nextTransition;
            }
            let recordId = transition[RECORD_SYMBOL];
            if (recordId) {
              if (recordId >= 96 && useTwoByteRecords) {
                target[position2++] = ((recordId -= 96) & 31) + 96;
                target[position2++] = recordId >> 5;
              } else
                target[position2++] = recordId;
            } else if (newRecord(transition, transition[KEYS_SYMBOL] || Object.keys(object), newTransitions) === false) {
              return writePlainObject(object);
            }
            for (let key in object)
              if (typeof object.hasOwnProperty !== "function" || object.hasOwnProperty(key)) {
                pack2(object[key]);
              }
          };
          const checkUseRecords = typeof this.useRecords == "function" && this.useRecords;
          const writeObject = checkUseRecords ? (object) => {
            checkUseRecords(object) ? writeRecord(object) : writePlainObject(object);
          } : writeRecord;
          const writeStruct = (object) => {
            let newPosition = packr._writeStruct(object, target, start, position2, structures, makeRoom, (value, newPosition2, notifySharedUpdate) => {
              if (notifySharedUpdate)
                return hasSharedUpdate = true;
              position2 = newPosition2;
              let startTarget = target;
              pack2(value);
              resetStructures();
              if (startTarget !== target) {
                return { position: position2, targetView, target };
              }
              return position2;
            });
            if (newPosition === 0)
              return writeObject(object);
            position2 = newPosition;
          };
          const makeRoom = (end) => {
            let newSize;
            if (end > 16777216) {
              if (end - start > MAX_BUFFER_SIZE)
                throw new Error("Packed buffer would be larger than maximum buffer size");
              newSize = Math.min(
                MAX_BUFFER_SIZE,
                Math.round(Math.max((end - start) * (end > 67108864 ? 1.25 : 2), 4194304) / 4096) * 4096
              );
            } else
              newSize = (Math.max(end - start << 2, target.length - 1) >> 12) + 1 << 12;
            let newBuffer = new ByteArrayAllocate(newSize);
            targetView = newBuffer.dataView || (newBuffer.dataView = new DataView(newBuffer.buffer, 0, newSize));
            end = Math.min(end, target.length);
            if (target.copy)
              target.copy(newBuffer, 0, start, end);
            else
              newBuffer.set(target.slice(start, end));
            position2 -= start;
            start = 0;
            safeEnd = newBuffer.length - 10;
            return target = newBuffer;
          };
          const newRecord = (transition, keys, newTransitions) => {
            let recordId = structures.nextId;
            if (!recordId)
              recordId = 64;
            if (recordId < sharedLimitId && (reentrantDepth && this.saveStructures || this.shouldShareStructure && !this.shouldShareStructure(keys))) {
              if (reentrantDepth && this.saveStructures && !(this.shouldShareStructure && !this.shouldShareStructure(keys)))
                (pendingNestedStructures || (pendingNestedStructures = [])).push(keys);
              if (!maxOwnStructures)
                return false;
              recordId = structures.nextOwnId;
              if (!(recordId < maxStructureId))
                recordId = sharedLimitId;
              structures.nextOwnId = recordId + 1;
            } else {
              if (recordId >= maxStructureId) {
                if (!maxOwnStructures)
                  return false;
                recordId = sharedLimitId;
              }
              structures.nextId = recordId + 1;
            }
            let highByte = keys.highByte = recordId >= 96 && useTwoByteRecords ? recordId - 96 >> 5 : -1;
            transition[RECORD_SYMBOL] = recordId;
            transition[KEYS_SYMBOL] = keys;
            structures[recordId - 64] = keys;
            if (recordId < sharedLimitId) {
              keys.isShared = true;
              structures.sharedLength = recordId - 63;
              hasSharedUpdate = true;
              if (highByte >= 0) {
                target[position2++] = (recordId & 31) + 96;
                target[position2++] = highByte;
              } else {
                target[position2++] = recordId;
              }
            } else {
              if (highByte >= 0) {
                target[position2++] = 213;
                target[position2++] = 114;
                target[position2++] = (recordId & 31) + 96;
                target[position2++] = highByte;
              } else {
                target[position2++] = 212;
                target[position2++] = 114;
                target[position2++] = recordId;
              }
              if (newTransitions)
                transitionsCount += serializationsSinceTransitionRebuild * newTransitions;
              if (recordIdsToRemove.length >= maxOwnStructures)
                recordIdsToRemove.shift()[RECORD_SYMBOL] = 0;
              recordIdsToRemove.push(transition);
              pack2(keys);
            }
          };
          const insertNewRecord = (transition, keys, insertionOffset, newTransitions) => {
            let mainTarget = target;
            let mainPosition = position2;
            let mainSafeEnd = safeEnd;
            let mainStart = start;
            target = keysTarget;
            position2 = 0;
            start = 0;
            if (!target)
              keysTarget = target = new ByteArrayAllocate(8192);
            safeEnd = target.length - 10;
            newRecord(transition, keys, newTransitions);
            keysTarget = target;
            let keysPosition = position2;
            target = mainTarget;
            position2 = mainPosition;
            safeEnd = mainSafeEnd;
            start = mainStart;
            if (keysPosition > 1) {
              let newEnd = position2 + keysPosition - 1;
              if (newEnd > safeEnd)
                makeRoom(newEnd);
              let insertionPosition = insertionOffset + start;
              target.copyWithin(insertionPosition + keysPosition, insertionPosition + 1, position2);
              target.set(keysTarget.slice(0, keysPosition), insertionPosition);
              position2 = newEnd;
            } else {
              target[insertionOffset + start] = keysTarget[0];
            }
          };
        }
        useBuffer(buffer2) {
          target = buffer2;
          target.dataView || (target.dataView = new DataView(target.buffer, target.byteOffset, target.byteLength));
          targetView = target.dataView;
          position2 = 0;
        }
        set position(value) {
          position2 = value;
        }
        get position() {
          return position2;
        }
        clearSharedData() {
          if (this.structures) {
            this.structures = [];
            this.lastNamedStructuresLength = 0;
          }
          if (this.typedStructs)
            this.typedStructs = [];
        }
      };
      dateToJSON = Date.prototype.toJSON;
      extensionClasses = [Date, Set, Error, RegExp, ArrayBuffer, Object.getPrototypeOf(Uint8Array.prototype).constructor, DataView, C1Type];
      extensions = [{
        pack(date, allocateForWrite, pack2) {
          let seconds = date.getTime() / 1e3;
          if ((this.useTimestamp32 || date.getMilliseconds() === 0) && seconds >= 0 && seconds < 4294967296) {
            let { target: target2, targetView: targetView2, position: position3 } = allocateForWrite(6);
            target2[position3++] = 214;
            target2[position3++] = 255;
            targetView2.setUint32(position3, seconds);
          } else if (seconds > 0 && seconds < 17179869184) {
            let { target: target2, targetView: targetView2, position: position3 } = allocateForWrite(10);
            target2[position3++] = 215;
            target2[position3++] = 255;
            targetView2.setUint32(position3, date.getMilliseconds() * 4e6 + (seconds / 4294967296 >> 0));
            targetView2.setUint32(position3 + 4, seconds);
          } else if (isNaN(seconds)) {
            if (this.onInvalidDate) {
              allocateForWrite(0);
              return pack2(this.onInvalidDate());
            }
            let { target: target2, targetView: targetView2, position: position3 } = allocateForWrite(3);
            target2[position3++] = 212;
            target2[position3++] = 255;
            target2[position3++] = 255;
          } else {
            let { target: target2, targetView: targetView2, position: position3 } = allocateForWrite(15);
            target2[position3++] = 199;
            target2[position3++] = 12;
            target2[position3++] = 255;
            targetView2.setUint32(position3, date.getMilliseconds() * 1e6);
            targetView2.setBigInt64(position3 + 4, BigInt(Math.floor(seconds)));
          }
        }
      }, {
        pack(set, allocateForWrite, pack2) {
          if (this.setAsEmptyObject) {
            allocateForWrite(0);
            return pack2({});
          }
          let array = Array.from(set);
          let { target: target2, position: position3 } = allocateForWrite(this.moreTypes ? 3 : 0);
          if (this.moreTypes) {
            target2[position3++] = 212;
            target2[position3++] = 115;
            target2[position3++] = 0;
          }
          pack2(array);
        }
      }, {
        pack(error, allocateForWrite, pack2) {
          let { target: target2, position: position3 } = allocateForWrite(this.moreTypes ? 3 : 0);
          if (this.moreTypes) {
            target2[position3++] = 212;
            target2[position3++] = 101;
            target2[position3++] = 0;
          }
          let errorData = [error.name, error.message, error.cause];
          if (typeof AggregateError === "function" && error instanceof AggregateError) {
            errorData.push(error.errors);
          }
          pack2(errorData);
        }
      }, {
        pack(regex, allocateForWrite, pack2) {
          let { target: target2, position: position3 } = allocateForWrite(this.moreTypes ? 3 : 0);
          if (this.moreTypes) {
            target2[position3++] = 212;
            target2[position3++] = 120;
            target2[position3++] = 0;
          }
          pack2([regex.source, regex.flags]);
        }
      }, {
        pack(arrayBuffer, allocateForWrite) {
          if (this.moreTypes)
            writeExtBuffer(arrayBuffer, 16, allocateForWrite);
          else
            writeBuffer(arrayBuffer, allocateForWrite);
        }
      }, {
        pack(typedArray, allocateForWrite) {
          let constructor = typedArray.constructor;
          if (constructor !== ByteArray && this.moreTypes)
            writeExtBuffer(typedArray, typedArrays.indexOf(constructor.name), allocateForWrite);
          else
            writeBuffer(typedArray, allocateForWrite);
        }
      }, {
        pack(arrayBuffer, allocateForWrite) {
          if (this.moreTypes)
            writeExtBuffer(arrayBuffer, 17, allocateForWrite);
          else
            writeBuffer(arrayBuffer, allocateForWrite);
        }
      }, {
        pack(c1, allocateForWrite) {
          let { target: target2, position: position3 } = allocateForWrite(1);
          target2[position3] = 193;
        }
      }];
      builtInExtensionCount = extensions.length;
      Packr.SUPPORTS_STRUCT_HOOKS = true;
      defaultPackr = new Packr({ useRecords: false });
      pack = defaultPackr.pack;
      encode2 = defaultPackr.pack;
      ({ NEVER, ALWAYS, DECIMAL_ROUND, DECIMAL_FIT } = FLOAT32_OPTIONS);
      REUSE_BUFFER_MODE = 512;
      RESET_BUFFER_MODE = 1024;
      RESERVE_START_SPACE = 2048;
    }
  });

  // node_modules/msgpackr/scan.js
  var init_scan = __esm({
    "node_modules/msgpackr/scan.js"() {
      init_unpack();
    }
  });

  // node_modules/msgpackr/iterators.js
  var init_iterators = __esm({
    "node_modules/msgpackr/iterators.js"() {
      init_pack();
      init_unpack();
      init_scan();
    }
  });

  // node_modules/msgpackr/index.js
  var init_msgpackr = __esm({
    "node_modules/msgpackr/index.js"() {
      init_pack();
      init_unpack();
      init_iterators();
    }
  });

  // node_modules/@colyseus/sdk/build/transport/H3Transport.mjs
  function concatBytes2(a, b) {
    const out = new Uint8Array(a.byteLength + b.byteLength);
    out.set(a, 0);
    out.set(b, a.byteLength);
    return out;
  }
  var MAX_LENGTH_PREFIX_BYTES, FrameReassembler, H3TransportTransport;
  var init_H3Transport = __esm({
    "node_modules/@colyseus/sdk/build/transport/H3Transport.mjs"() {
      init_build2();
      init_build();
      MAX_LENGTH_PREFIX_BYTES = 9;
      FrameReassembler = class {
        constructor() {
          __publicField(this, "pending", new Uint8Array(0));
        }
        push(chunk) {
          if (!chunk || chunk.byteLength === 0) {
            return [];
          }
          const bytes = this.pending.byteLength === 0 ? chunk : concatBytes2(this.pending, chunk);
          const frames = [];
          let offset = 0;
          while (offset < bytes.byteLength) {
            const it = { offset };
            let length;
            try {
              length = decode.number(bytes, it);
            } catch (e) {
              if (bytes.byteLength - offset <= MAX_LENGTH_PREFIX_BYTES) {
                break;
              }
              throw e;
            }
            if (!(length >= 0)) {
              throw new Error(`H3Transport: invalid frame length (${length})`);
            }
            const frameEnd = it.offset + length;
            if (frameEnd > bytes.byteLength) {
              break;
            }
            frames.push(bytes.subarray(it.offset, frameEnd));
            offset = frameEnd;
          }
          this.pending = offset < bytes.byteLength ? bytes.slice(offset) : new Uint8Array(0);
          return frames;
        }
      };
      H3TransportTransport = class {
        constructor(events) {
          __publicField(this, "wt");
          /** Connect URL — exposed so tooling (e.g. the debug panel) can show the
           *  endpoint, mirroring `WebSocketTransport.ws.url`. */
          __publicField(this, "url");
          __publicField(this, "isOpen", false);
          __publicField(this, "events");
          __publicField(this, "reader");
          __publicField(this, "writer");
          __publicField(this, "unreliableReader");
          __publicField(this, "unreliableWriter");
          __publicField(this, "lengthPrefixBuffer", new Uint8Array(9));
          // 9 bytes is the maximum length of a length prefix
          __publicField(this, "reliableReassembler", new FrameReassembler());
          __publicField(this, "unreliableReassembler", new FrameReassembler());
          this.events = events;
        }
        connect(url, options = {}) {
          this.url = url;
          const wtOpts = options.fingerprint && {
            // requireUnreliable: true,
            // congestionControl: "default", // "low-latency" || "throughput"
            serverCertificateHashes: [{
              algorithm: "sha-256",
              // Pass the Uint8Array VIEW, not `.buffer`: the @fails-components Node client
              // (1.6) rejects a raw ArrayBuffer here, silently failing the cert-hash match
              // → "Opening handshake failed". Browsers accept either; Node wants the view.
              value: new Uint8Array(options.fingerprint)
            }]
          } || void 0;
          this.wt = new WebTransport(url, wtOpts);
          this.wt.ready.then((e) => {
            console.log("WebTransport ready!", e);
            this.isOpen = true;
            this.unreliableReader = this.wt.datagrams.readable.getReader();
            const datagrams = this.wt.datagrams;
            this.unreliableWriter = (datagrams.createWritable ? datagrams.createWritable() : datagrams.writable).getWriter();
            const incomingBidi = this.wt.incomingBidirectionalStreams.getReader();
            incomingBidi.read().then((stream) => {
              this.reader = stream.value.readable.getReader();
              this.writer = stream.value.writable.getWriter();
              this.sendSeatReservation(options.roomId, options.sessionId, options.reconnectionToken, options.skipHandshake);
              this.readIncomingData();
              this.readIncomingUnreliableData();
            }).catch((e2) => {
              console.error("failed to read incoming stream", e2);
              console.error("TODO: close the connection");
            });
          }).catch((e) => {
            console.log("WebTransport not ready!", e);
            this._close();
          });
          this.wt.closed.then((e) => {
            console.log("WebTransport closed w/ success", e);
            this.events.onclose({ code: e.closeCode, reason: e.reason });
          }).catch((e) => {
            console.log("WebTransport closed w/ error", e);
            this.events.onerror(e);
            this.events.onclose({ code: e.closeCode, reason: e.reason });
          }).finally(() => {
            this._close();
          });
        }
        send(data) {
          this.writer.write(this.frame(data));
        }
        sendUnreliable(data) {
          this.unreliableWriter.write(this.frame(data));
        }
        /**
         * Length-prefix a payload for the wire. Normalizes the input to a typed array
         * first: unlike `ws.send()` (which accepts an ArrayBuffer directly), we frame
         * manually — reading `.length` and copying via `.set()` — so a bare ArrayBuffer
         * (e.g. the debug panel's latency-sim clone) must be wrapped, or `.length` is
         * `undefined` and the allocation/copy goes out of bounds.
         */
        frame(data) {
          const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
          const prefixLength = encode.number(this.lengthPrefixBuffer, bytes.length, { offset: 0 });
          const out = new Uint8Array(prefixLength + bytes.length);
          out.set(this.lengthPrefixBuffer.subarray(0, prefixLength), 0);
          out.set(bytes, prefixLength);
          return out;
        }
        close(code, reason) {
          this.isOpen = false;
          try {
            const ret = this.wt?.close({ closeCode: code, reason });
            if (ret && typeof ret.catch === "function") {
              ret.catch(() => {
              });
            }
          } catch (e) {
          }
        }
        readIncomingData() {
          return this.readLoop(this.reader, this.reliableReassembler, "reliable");
        }
        readIncomingUnreliableData() {
          return this.readLoop(this.unreliableReader, this.unreliableReassembler, "unreliable");
        }
        async readLoop(reader, reassembler, channel) {
          while (this.isOpen) {
            let frames;
            try {
              const result = await reader.read();
              if (result.done || !result.value) {
                return;
              }
              frames = reassembler.push(result.value);
            } catch (e) {
              await this.onChannelFailure(channel, e);
              return;
            }
            for (const frame of frames) {
              this.events.onmessage({ data: frame });
            }
          }
        }
        /**
         * Drops the connection after a read loop failed: a rejected `read()`, or a
         * frame whose length prefix breaks the stream's framing for good.
         *
         * A rejected `read()` is the end of that channel, never a hiccup: an errored
         * ReadableStream stays errored, so retrying re-raises the same rejection (a
         * busy loop) and a fresh reader taken off the same stream is born errored.
         * With nothing to recover, the only alternative to closing is a transport
         * that reports itself open but can never deliver another frame.
         */
        async onChannelFailure(channel, e) {
          await new Promise((resolve) => setTimeout(resolve, 0));
          if (!this.isOpen) {
            return;
          }
          console.error(`H3Transport: stopped reading the ${channel} channel while the session was open`, e);
          this.close(CloseCode.ABNORMAL_CLOSURE, `h3 ${channel} channel failed`);
        }
        sendSeatReservation(roomId, sessionId, reconnectionToken, skipHandshake) {
          const it = { offset: 0 };
          const bytes = [];
          encode.string(bytes, roomId, it);
          encode.string(bytes, sessionId, it);
          if (reconnectionToken) {
            encode.string(bytes, reconnectionToken, it);
          }
          if (skipHandshake) {
            encode.boolean(bytes, 1, it);
          }
          this.writer.write(new Uint8Array(bytes).buffer);
        }
        _close() {
          this.isOpen = false;
        }
      };
    }
  });

  // node_modules/ws/browser.js
  var require_browser = __commonJS({
    "node_modules/ws/browser.js"(exports, module) {
      "use strict";
      module.exports = function() {
        throw new Error(
          "ws does not work in the browser. Browser clients must use the native WebSocket object"
        );
      };
    }
  });

  // node_modules/@colyseus/sdk/build/transport/WebSocketTransport.mjs
  var import_ws, WebSocket, warnedNoUnreliableChannel, WebSocketTransport;
  var init_WebSocketTransport = __esm({
    "node_modules/@colyseus/sdk/build/transport/WebSocketTransport.mjs"() {
      import_ws = __toESM(require_browser(), 1);
      init_build();
      WebSocket = globalThis.WebSocket || import_ws.default;
      warnedNoUnreliableChannel = false;
      WebSocketTransport = class {
        constructor(events) {
          __publicField(this, "ws");
          __publicField(this, "protocols");
          __publicField(this, "events");
          this.events = events;
        }
        send(data) {
          this.ws.send(data);
        }
        /**
         * WebSocket has no unreliable channel, so this falls back to the reliable
         * one — which is what every caller is written against (see `sendRequest`,
         * and the input handle's redundancy ring). Dropping instead loses every
         * `mode:"unreliable"` input and request silently: the server never sees
         * them, and the client's pending set grows without bound because nothing
         * is ever acked.
         *
         * The cost of falling back is bandwidth, not correctness — an input ring
         * carries `historySize` redundant slots the ordered channel doesn't need,
         * and the server dedupes them by wire seq exactly as it would over
         * datagrams. Use `@colyseus/h3-transport` for real unreliable delivery.
         */
        sendUnreliable(data) {
          if (!warnedNoUnreliableChannel) {
            warnedNoUnreliableChannel = true;
            console.warn('@colyseus/sdk: the WebSocket transport has no unreliable channel \u2014 sending `mode:"unreliable"` traffic reliably instead. Use @colyseus/h3-transport (WebTransport) for datagram delivery.');
          }
          this.send(data);
        }
        /**
         * @param url URL to connect to
         * @param headers custom headers to send with the connection (only supported in Node.js. Web Browsers do not allow setting custom headers)
         */
        connect(url, headers) {
          if (typeof document !== "undefined") {
            this.ws = new WebSocket(url, this.protocols);
          } else {
            try {
              this.ws = new WebSocket(url, { headers, protocols: this.protocols });
            } catch (e) {
              this.ws = new WebSocket(url, this.protocols);
            }
          }
          const ws = this.ws;
          let opened = false;
          let closed = false;
          const onclose = (event) => {
            if (closed) {
              return;
            }
            closed = true;
            this.events.onclose?.(event);
          };
          ws.binaryType = "arraybuffer";
          ws.onopen = (event) => {
            opened = true;
            this.events.onopen?.(event);
          };
          ws.onmessage = (event) => this.events.onmessage?.(event);
          ws.onclose = onclose;
          ws.onerror = (event) => {
            if (!opened) {
              ws.onerror = null;
              setTimeout(() => {
                if (ws.onclose === onclose) {
                  onclose({ code: CloseCode.ABNORMAL_CLOSURE, reason: "" });
                }
              }, 0);
            }
            this.events.onerror?.(event);
          };
        }
        close(code, reason) {
          try {
            if (code === CloseCode.MAY_TRY_RECONNECT && this.events.onclose) {
              this.ws.onclose = null;
              this.events.onclose({ code, reason });
            }
          } finally {
            this.ws.close(code, reason);
          }
        }
        get isOpen() {
          return this.ws.readyState === WebSocket.OPEN;
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/Connection.mjs
  var onOfflineListeners, hasGlobalEventListeners, __offlineListener, Connection;
  var init_Connection = __esm({
    "node_modules/@colyseus/sdk/build/Connection.mjs"() {
      init_H3Transport();
      init_WebSocketTransport();
      init_build();
      onOfflineListeners = [];
      hasGlobalEventListeners = typeof addEventListener === "function" && typeof removeEventListener === "function";
      if (hasGlobalEventListeners) {
        addEventListener("offline", () => {
          console.warn(`@colyseus/sdk: \u{1F6D1} Network offline. Closing ${onOfflineListeners.length} connection(s)`);
          onOfflineListeners.slice().forEach((listener) => listener());
        }, false);
      }
      Connection = class {
        constructor(protocol) {
          __publicField(this, "transport");
          __publicField(this, "events", {});
          __publicField(this, "url");
          __publicField(this, "options");
          __privateAdd(this, __offlineListener, hasGlobalEventListeners ? () => this.close(CloseCode.MAY_TRY_RECONNECT) : null);
          switch (protocol) {
            case "h3":
              this.transport = new H3TransportTransport(this.events);
              break;
            default:
              this.transport = new WebSocketTransport(this.events);
              break;
          }
        }
        connect(url, options) {
          if (hasGlobalEventListeners) {
            const onOpen = this.events.onopen;
            this.events.onopen = (ev) => {
              onOfflineListeners.push(__privateGet(this, __offlineListener));
              onOpen?.(ev);
            };
            const onClose = this.events.onclose;
            this.events.onclose = (ev) => {
              const index = onOfflineListeners.indexOf(__privateGet(this, __offlineListener));
              if (index !== -1) {
                onOfflineListeners.splice(index, 1);
              }
              onClose?.(ev);
            };
          }
          this.url = url;
          this.options = options;
          this.transport.connect(url, options);
        }
        send(data) {
          this.transport.send(data);
        }
        sendUnreliable(data) {
          this.transport.sendUnreliable(data);
        }
        reconnect(queryParams) {
          if (this.transport instanceof H3TransportTransport) {
            this.transport.connect(this.url, { ...this.options, ...queryParams });
            return;
          }
          const url = new URL(this.url);
          for (const key in queryParams) {
            url.searchParams.set(key, queryParams[key]);
          }
          this.transport.connect(url.toString(), this.options);
        }
        close(code, reason) {
          this.transport.close(code, reason);
        }
        get isOpen() {
          return this.transport.isOpen;
        }
      };
      __offlineListener = new WeakMap();
    }
  });

  // node_modules/@colyseus/sdk/build/serializer/Serializer.mjs
  function registerSerializer(id, serializer) {
    serializers[id] = serializer;
  }
  function getSerializer(id) {
    const serializer = serializers[id];
    if (!serializer) {
      throw new Error("missing serializer: " + id);
    }
    return serializer;
  }
  var serializers;
  var init_Serializer = __esm({
    "node_modules/@colyseus/sdk/build/serializer/Serializer.mjs"() {
      serializers = {};
    }
  });

  // node_modules/@colyseus/sdk/build/core/nanoevents.mjs
  var createNanoEvents;
  var init_nanoevents = __esm({
    "node_modules/@colyseus/sdk/build/core/nanoevents.mjs"() {
      createNanoEvents = () => ({
        emit(event, ...args) {
          let callbacks = this.events[event] || [];
          for (let i = 0, length = callbacks.length; i < length; i++) {
            callbacks[i](...args);
          }
        },
        events: {},
        on(event, cb) {
          this.events[event]?.push(cb) || (this.events[event] = [cb]);
          return () => {
            this.events[event] = this.events[event]?.filter((i) => cb !== i);
          };
        }
      });
    }
  });

  // node_modules/@colyseus/sdk/build/core/signal.mjs
  function createSignal() {
    const emitter = new EventEmitter();
    function register(cb) {
      return emitter.register(cb, this === null);
    }
    ;
    register.once = (cb) => {
      const callback = function(...args) {
        emitter.remove(callback);
        cb.apply(this, args);
      };
      onceTargets.set(callback, cb);
      emitter.register(callback);
    };
    register.remove = (cb) => emitter.remove(cb);
    register.invoke = (...args) => emitter.invoke(...args);
    register.invokeAsync = (...args) => emitter.invokeAsync(...args);
    register.clear = () => emitter.clear();
    return register;
  }
  var onceTargets, EventEmitter;
  var init_signal = __esm({
    "node_modules/@colyseus/sdk/build/core/signal.mjs"() {
      onceTargets = /* @__PURE__ */ new WeakMap();
      EventEmitter = class {
        constructor() {
          __publicField(this, "handlers", []);
        }
        register(cb, once = false) {
          this.handlers.push(cb);
          return this;
        }
        invoke(...args) {
          const handlers = this.handlers;
          let thrown = false;
          let error;
          for (let i = 0, l = handlers.length; i < l; i++) {
            try {
              handlers[i].apply(this, args);
            } catch (e) {
              if (!thrown) {
                thrown = true;
                error = e;
              }
            }
          }
          if (thrown) {
            throw error;
          }
        }
        invokeAsync(...args) {
          return Promise.all(this.handlers.map((handler) => handler.apply(this, args)));
        }
        remove(cb) {
          let index = this.handlers.indexOf(cb);
          if (index === -1) {
            index = this.handlers.findIndex((h) => onceTargets.get(h) === cb);
          }
          if (index !== -1) {
            this.handlers = this.handlers.filter((_, i) => i !== index);
          }
        }
        clear() {
          this.handlers = [];
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/serializer/SchemaSerializer.mjs
  function getStateCallbacks(room) {
    try {
      return getDecoderStateCallbacks(room["serializer"].decoder);
    } catch (e) {
      return void 0;
    }
  }
  var SchemaSerializer;
  var init_SchemaSerializer = __esm({
    "node_modules/@colyseus/sdk/build/serializer/SchemaSerializer.mjs"() {
      init_build2();
      SchemaSerializer = class {
        constructor() {
          __publicField(this, "state");
          __publicField(this, "decoder");
        }
        setState(encodedState, it) {
          if (this.decoder.root.refs.size > 1 && typeof this.decoder.decodeResync === "function") {
            this.decoder.decodeResync(encodedState, it);
          } else {
            this.decoder.decode(encodedState, it);
          }
        }
        getState() {
          return this.state;
        }
        patch(patches, it) {
          return this.decoder.decode(patches, it);
        }
        teardown() {
          this.decoder.root.clearRefs();
        }
        handshake(bytes, it) {
          if (this.state) {
            Reflection.decode(bytes, it);
            this.decoder = new Decoder(this.state);
          } else {
            this.decoder = Reflection.decode(bytes, it);
            this.state = this.decoder.state;
          }
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/Reconnection.mjs
  function createReconnection() {
    return {
      enabled: true,
      retryCount: 0,
      maxRetries: 15,
      delay: 100,
      minDelay: 100,
      maxDelay: 5e3,
      minUptime: 5e3,
      backoff: exponentialBackoff,
      maxEnqueuedMessages: 10,
      enqueuedMessages: [],
      isReconnecting: false
    };
  }
  function enqueueMessage(room, message) {
    room.reconnection.enqueuedMessages.push({ data: message });
    if (room.reconnection.enqueuedMessages.length > room.reconnection.maxEnqueuedMessages) {
      room.reconnection.enqueuedMessages.shift();
    }
  }
  var exponentialBackoff;
  var init_Reconnection = __esm({
    "node_modules/@colyseus/sdk/build/Reconnection.mjs"() {
      exponentialBackoff = (attempt, delay) => {
        return Math.floor(Math.pow(2, attempt) * delay);
      };
    }
  });

  // node_modules/@colyseus/sdk/build/RoomRequest.mjs
  function toRequestError(payload, faulted) {
    if (!faulted) {
      const error2 = new Error("request rejected");
      error2.name = "rejected";
      error2.reason = payload;
      return error2;
    }
    const error = new Error(payload?.message ?? "request failed");
    if (payload?.name) {
      error.name = payload.name;
    }
    if (payload?.code !== void 0) {
      error.code = payload.code;
    }
    return error;
  }
  var init_RoomRequest = __esm({
    "node_modules/@colyseus/sdk/build/RoomRequest.mjs"() {
    }
  });

  // node_modules/@colyseus/sdk/build/Room.mjs
  var _lastPingTime, _pingCallback, _nextRequestId, _pending, _input, _lastUnreliableSeq, _Room_instances, mintRequestId_fn, encodeRequestFrame_fn, rejectAllPending_fn, dispatchFrame_fn, _Room, Room;
  var init_Room = __esm({
    "node_modules/@colyseus/sdk/build/Room.mjs"() {
      init_build();
      init_build2();
      init_RoomInput();
      init_msgpackr();
      init_Connection();
      init_Serializer();
      init_nanoevents();
      init_signal();
      init_SchemaSerializer();
      init_RoomClock();
      init_Reconnection();
      init_RoomRequest();
      init_utils();
      _Room = class _Room {
        constructor(name, rootSchema) {
          __privateAdd(this, _Room_instances);
          __publicField(this, "roomId");
          __publicField(this, "sessionId");
          __publicField(this, "reconnectionToken");
          __publicField(this, "name");
          __publicField(this, "connection");
          // Public signals
          __publicField(this, "onStateChange", createSignal());
          __publicField(this, "onError", createSignal());
          __publicField(this, "onLeave", createSignal());
          __publicField(this, "onReconnect", createSignal());
          __publicField(this, "onDrop", createSignal());
          __publicField(this, "onJoin", createSignal());
          __publicField(this, "serializerId");
          __publicField(this, "serializer");
          // reconnection logic
          __publicField(this, "reconnection", createReconnection());
          __publicField(this, "joinedAtTime", 0);
          /**
           * Server-time + RTT estimator, driven by the {@link ProtocolModifier.TIMED}
           * prefix that servers emit when `defineInput()` was called.
           *
           * PRESENCE CONTRACT: `clock` is never `undefined` and always satisfies
           * {@link RoomClock} — every member, including `renderNow()`, is callable
           * with no optional chaining and no fallback.
           *
           * - Defaults to a shared frozen {@link NULL_CLOCK} so `room.clock.serverNow()`
           *   always works. The shim returns the client's own `performance.now()` and
           *   reports `0` for RTT. Rooms that never call `defineInput()` keep this
           *   stub for the whole session — zero allocation cost for chat / lobby /
           *   turn-based rooms.
           * - After handshake on an input room, a default {@link RoomClockImpl} is
           *   instantiated. Users can swap their own implementation in via
           *   `room.clock = new MyClock()` between `await joinOrCreate(...)` and
           *   the first state message (any state-message arrival is on a future
           *   microtask, so a synchronous swap is race-free). A custom clock with no
           *   slew state of its own satisfies the `renderNow` guarantee by aliasing:
           *   `renderNow() { return this.serverNow(); }`.
           */
          __publicField(this, "clock", NULL_CLOCK);
          __publicField(this, "onMessageHandlers", createNanoEvents());
          __publicField(this, "packr");
          __publicField(this, "sharedBuffer");
          __privateAdd(this, _lastPingTime, 0);
          __privateAdd(this, _pingCallback);
          /** Monotonic id correlating a {@link Protocol.ROOM_REQUEST} with its reply. @internal */
          __privateAdd(this, _nextRequestId, 0);
          /**
           * In-flight round-trips awaiting a {@link Protocol.ROOM_RESPONSE}, keyed by the
           * monotonic request id. `onReply` receives the decoded outcome `(ok, payload,
           * faulted)`; `onClose` (optional) rejects on disconnect — its absence drops the
           * registration silently. @internal
           */
          __privateAdd(this, _pending, /* @__PURE__ */ new Map());
          /**
           * Per-room input state — schema ctor, server-advertised stamp/rate flags,
           * and the cached {@link InputHandle} — all grouped in {@link RoomInput}.
           * Lazily created only when the room declares input (an `INPUT_*` handshake
           * section arrives) or `input()` is called; stays `undefined` for chat /
           * lobby / turn-based rooms — zero allocation.
           * @internal
           */
          __privateAdd(this, _input);
          /**
           * Seq of the newest {@link ProtocolModifier.UNRELIABLE} patch applied, so a
           * reordered datagram can be dropped rather than write a stale value. Wraps
           * at 65536; `0` is the post-`ROOM_STATE` baseline. Stays `0` forever on
           * rooms whose state declares no `@unreliable` field.
           * @internal
           */
          __privateAdd(this, _lastUnreliableSeq, 0);
          // TS-private, not # (also finish()): leave() must work through a Proxy (Vue reactive, valtio)
          /** Pending auto-reconnection attempt; a consented `leave()` cancels it. */
          __publicField(this, "retryTimeout");
          /**
           * A consented `leave()` is pending: the socket's close ends the room (a drop
           * as CONSENTED instead of reconnecting), or, before the join, JOIN_ROOM
           * sends LEAVE_ROOM.
           */
          __publicField(this, "leaving", false);
          /** The code `onLeave` fired with, once the room has left. */
          __publicField(this, "leaveCode");
          this.name = name;
          this.packr = new Packr();
          this.sharedBuffer = new Uint8Array(8192);
          if (rootSchema) {
            const serializer = new (getSerializer("schema"))();
            this.serializer = serializer;
            const state = new rootSchema();
            serializer.state = state;
            serializer.decoder = new Decoder(state);
          }
          this.onLeave(() => {
            this.removeAllListeners();
            this.destroy();
          });
        }
        connect(endpoint, options, headers) {
          this.connection = new Connection(options.protocol);
          this.connection.events.onmessage = this.onMessageCallback.bind(this);
          this.connection.events.onclose = (e) => {
            __privateMethod(this, _Room_instances, rejectAllPending_fn).call(this, "connection closed before a response was received.");
            if (this.leaveCode !== void 0) {
              return;
            }
            if (this.joinedAtTime === 0) {
              console.warn?.(`Room connection was closed unexpectedly (${e.code}): ${e.reason}`);
              try {
                this.onError.invoke(e.code, e.reason);
              } finally {
                if (this.leaving) {
                  this.finish(CloseCode.CONSENTED);
                }
              }
              return;
            }
            if (e.code === CloseCode.NO_STATUS_RECEIVED || e.code === CloseCode.ABNORMAL_CLOSURE || e.code === CloseCode.GOING_AWAY || e.code === CloseCode.MAY_TRY_RECONNECT) {
              if (this.leaving) {
                this.finish(CloseCode.CONSENTED);
                return;
              }
              try {
                this.onDrop.invoke(e.code, e.reason);
              } finally {
                this.handleReconnection(e.code, e.reason);
              }
            } else {
              this.finish(e.code, e.reason);
            }
          };
          this.connection.events.onerror = (e) => {
            this.onError.invoke(e.code, e.reason);
          };
          const skipHandshake = this.serializer?.getState() !== void 0;
          if (options.protocol === "h3") {
            const url = new URL(endpoint);
            this.connection.connect(url.origin, { ...options, skipHandshake });
          } else {
            this.connection.connect(`${endpoint}${skipHandshake ? "&skipHandshake=1" : ""}`, headers);
          }
        }
        /**
         * Leave the room. Resolves with the close code once the room has left.
         *
         * A consented leave (the default) also ends automatic reconnection: if the
         * connection has dropped, pending retries are cancelled and the room leaves
         * locally with `CloseCode.CONSENTED`, without waiting for the server.
         * Called before the room has joined, it leaves as soon as the join
         * completes.
         *
         * `leave(false)` closes the connection without consent, which the server
         * treats as a drop: automatic reconnection applies as usual.
         *
         * Calling it on a room that has already left resolves with the code it
         * left with.
         */
        leave(consented = true) {
          if (this.leaveCode !== void 0) {
            return Promise.resolve(this.leaveCode);
          }
          return new Promise((resolve) => {
            this.onLeave((code) => {
              Promise.resolve(code).then(resolve);
            });
            if (!this.connection) {
              this.finish(CloseCode.CONSENTED);
            } else if (!consented) {
              this.connection.close();
            } else {
              this.leaving = true;
              if (this.reconnection.isReconnecting) {
                try {
                  this.finish(CloseCode.CONSENTED);
                } finally {
                  this.connection.close();
                }
              } else if (this.connection.isOpen) {
                this.sharedBuffer[0] = Protocol.LEAVE_ROOM;
                this.connection.send(this.sharedBuffer.subarray(0, 1));
              }
            }
          });
        }
        /** Every way the room ends goes through here: `onLeave` fires once and retries stop. */
        finish(code, reason) {
          if (this.leaveCode !== void 0) {
            return;
          }
          this.leaveCode = code;
          clearTimeout(this.retryTimeout);
          this.reconnection.isReconnecting = false;
          this.onLeave.invoke(code, reason);
        }
        onMessage(type2, callback) {
          return this.onMessageHandlers.on(this.getMessageHandlerKey(type2), callback);
        }
        ping(callback) {
          if (!this.connection?.isOpen) {
            return;
          }
          __privateSet(this, _lastPingTime, now());
          __privateSet(this, _pingCallback, callback);
          this.sharedBuffer[0] = Protocol.PING;
          this.connection.send(this.sharedBuffer.subarray(0, 1));
        }
        send(messageType, payload, callback) {
          if (callback !== void 0) {
            this.request(messageType, payload).then((response) => callback(response, void 0), (error) => callback(void 0, error));
            return;
          }
          const it = { offset: 1 };
          this.sharedBuffer[0] = Protocol.ROOM_DATA;
          if (typeof messageType === "string") {
            encode.string(this.sharedBuffer, messageType, it);
          } else {
            encode.number(this.sharedBuffer, messageType, it);
          }
          const headerLength = it.offset;
          let data;
          if (payload !== void 0) {
            data = this.packr.pack(payload, RESERVE_START_SPACE | headerLength);
            data.set(this.sharedBuffer.subarray(0, headerLength), 0);
          } else {
            data = this.sharedBuffer.subarray(0, headerLength);
          }
          if (!this.connection.isOpen) {
            enqueueMessage(this, new Uint8Array(data));
          } else {
            this.connection.send(data);
          }
        }
        request(messageType, payload, options) {
          if (!this.connection.isOpen) {
            return Promise.reject(new Error(`cannot send request "${messageType}": connection is not open.`));
          }
          const timeoutMs = options?.timeout ?? _Room.defaultRequestTimeout;
          return new Promise((resolve, reject) => {
            let timer;
            const id = this.sendRequest(messageType, payload, { mode: options?.mode }, (ok, replyPayload, faulted) => {
              clearTimeout(timer);
              if (ok) {
                resolve(replyPayload);
              } else {
                reject(toRequestError(replyPayload, faulted));
              }
            }, (reason) => {
              clearTimeout(timer);
              reject(new Error(reason));
            });
            timer = setTimeout(() => {
              this.cancelRequest(id);
              reject(new Error(`request "${messageType}" timed out after ${timeoutMs}ms.`));
            }, timeoutMs);
          });
        }
        /**
         * Low-level round-trip primitive: register `onReply` (called once with the
         * decoded outcome when the server replies) and transmit a
         * {@link Protocol.ROOM_REQUEST} (`mode` picks the channel). {@link request}
         * wraps it with a promise + timeout. `onClose` (optional) is invoked on
         * disconnect — omit it to drop the registration silently. Returns the request
         * id, or `-1` if an unreliable send couldn't be transmitted (offline). @internal
         */
        sendRequest(messageType, payload, opts, onReply, onClose) {
          const requestId = __privateMethod(this, _Room_instances, mintRequestId_fn).call(this);
          const data = __privateMethod(this, _Room_instances, encodeRequestFrame_fn).call(this, requestId, messageType, payload);
          if (opts.mode === "unreliable") {
            if (!this.connection.isOpen) {
              return -1;
            }
            this.connection.sendUnreliable(data);
          } else if (this.connection.isOpen) {
            this.connection.send(data);
          } else {
            enqueueMessage(this, new Uint8Array(data));
          }
          __privateGet(this, _pending).set(requestId, { onReply, onClose });
          return requestId;
        }
        /** Drop a pending round-trip (request timeout, or the predict layer's TTL/cancel
         *  path). Idempotent. @internal */
        cancelRequest(id) {
          __privateGet(this, _pending).delete(id);
        }
        sendUnreliable(type2, message) {
          if (!this.connection.isOpen) {
            return;
          }
          const it = { offset: 1 };
          this.sharedBuffer[0] = Protocol.ROOM_DATA;
          if (typeof type2 === "string") {
            encode.string(this.sharedBuffer, type2, it);
          } else {
            encode.number(this.sharedBuffer, type2, it);
          }
          const headerLength = it.offset;
          let data;
          if (message !== void 0) {
            data = this.packr.pack(message, RESERVE_START_SPACE | headerLength);
            data.set(this.sharedBuffer.subarray(0, headerLength), 0);
          } else {
            data = this.sharedBuffer.subarray(0, headerLength);
          }
          this.connection.sendUnreliable(data);
        }
        sendBytes(type2, bytes) {
          const it = { offset: 1 };
          this.sharedBuffer[0] = Protocol.ROOM_DATA_BYTES;
          if (typeof type2 === "string") {
            encode.string(this.sharedBuffer, type2, it);
          } else {
            encode.number(this.sharedBuffer, type2, it);
          }
          const headerLength = it.offset;
          if (headerLength + bytes.byteLength > this.sharedBuffer.byteLength) {
            const newBuffer = new Uint8Array(headerLength + bytes.byteLength);
            newBuffer.set(this.sharedBuffer.subarray(0, headerLength));
            this.sharedBuffer = newBuffer;
          }
          this.sharedBuffer.set(bytes, headerLength);
          if (!this.connection.isOpen) {
            enqueueMessage(this, this.sharedBuffer.subarray(0, headerLength + bytes.byteLength));
          } else {
            this.connection.send(this.sharedBuffer.subarray(0, headerLength + bytes.byteLength));
          }
        }
        /**
         * Get the per-room input handle. Lazily created on first call and cached;
         * subsequent calls return the same handle (options on later calls are
         * ignored — a warning fires once if they differ from the handle's config).
         *
         * Schema discovery, in order:
         * 1. `options.type` — explicit constructor (overrides everything).
         * 2. Server-sent reflection from the JOIN handshake — populated when the
         *    server room called `defineInput()`. The synthesized class has the
         *    same fields as the server's input schema; `instanceof YourInput`
         *    won't pass on it.
         *
         * Throws if neither source has produced a constructor.
         *
         * Inputs are always delta-encoded; every `send()` transmits one input
         * (a body-less frame when nothing changed). For rollback netcode, prefer
         * `{ mode: "unreliable", historySize: 4 }`: tiny per-tick payloads,
         * redundancy across drops, idempotent under reordering.
         *
         * @example
         * ```typescript
         * const room = await client.joinOrCreate<typeof FpsRoom>("fps");
         * const input = room.input({ mode: "unreliable" });   // type from server
         * // each simulation tick:
         * input.data.seq++;
         * input.data.vx = vx;
         * input.data.vy = vy;
         * input.send();
         * ```
         */
        input(options) {
          return (__privateGet(this, _input) ?? __privateSet(this, _input, new RoomInput(this))).handle(options);
        }
        get state() {
          return this.serializer.getState();
        }
        removeAllListeners() {
          this.onJoin.clear();
          this.onStateChange.clear();
          this.onError.clear();
          this.onLeave.clear();
          this.onReconnect.clear();
          this.onDrop.clear();
          this.onMessageHandlers.events = {};
          if (this.serializer instanceof SchemaSerializer) {
            this.serializer.decoder.root.callbacks = {};
          }
        }
        onMessageCallback(event) {
          if (this.leaveCode !== void 0) {
            return;
          }
          __privateMethod(this, _Room_instances, dispatchFrame_fn).call(this, new Uint8Array(event.data));
        }
        dispatchMessage(type2, message) {
          const messageType = this.getMessageHandlerKey(type2);
          if (this.onMessageHandlers.events[messageType]) {
            this.onMessageHandlers.emit(messageType, message);
          } else if (this.onMessageHandlers.events["*"]) {
            this.onMessageHandlers.emit("*", type2, message);
          } else if (!messageType.startsWith("__")) {
            console.warn?.(`@colyseus/sdk: onMessage() not registered for type '${type2}'.`);
          }
        }
        destroy() {
          if (this.serializer) {
            this.serializer.teardown();
          }
        }
        getMessageHandlerKey(type2) {
          switch (typeof type2) {
            // string
            case "string":
              return type2;
            // number
            case "number":
              return `i${type2}`;
            default:
              throw new Error("invalid message type.");
          }
        }
        handleReconnection(code, reason) {
          if (this.leaving) {
            this.finish(CloseCode.CONSENTED);
            return;
          }
          if (!this.reconnection.enabled) {
            this.finish(code, reason);
            return;
          }
          if (Date.now() - this.joinedAtTime < this.reconnection.minUptime) {
            console.info(`[Colyseus reconnection]: ${String.fromCodePoint(10060)} Room has not been up for long enough for automatic reconnection. (min uptime: ${this.reconnection.minUptime}ms)`);
            this.finish(CloseCode.ABNORMAL_CLOSURE, "Room uptime too short for reconnection.");
            return;
          }
          if (!this.reconnection.isReconnecting) {
            this.reconnection.retryCount = 0;
            this.reconnection.isReconnecting = true;
            __privateGet(this, _input)?.reset();
          }
          this.retryReconnection();
        }
        retryReconnection() {
          if (this.reconnection.retryCount >= this.reconnection.maxRetries) {
            console.info(`[Colyseus reconnection]: ${String.fromCodePoint(10060)} \u274C Reconnection failed after ${this.reconnection.maxRetries} attempts.`);
            this.finish(CloseCode.FAILED_TO_RECONNECT, "No more retries. Reconnection failed.");
            return;
          }
          this.reconnection.retryCount++;
          const delay = Math.min(this.reconnection.maxDelay, Math.max(this.reconnection.minDelay, this.reconnection.backoff(this.reconnection.retryCount, this.reconnection.delay)));
          console.info(`[Colyseus reconnection]: ${String.fromCodePoint(9203)} will retry in ${(delay / 1e3).toFixed(1)} seconds...`);
          this.retryTimeout = setTimeout(() => {
            try {
              console.info(`[Colyseus reconnection]: ${String.fromCodePoint(128260)} Re-establishing sessionId '${this.sessionId}' with roomId '${this.roomId}'... (attempt ${this.reconnection.retryCount} of ${this.reconnection.maxRetries})`);
              this.connection.reconnect({
                reconnectionToken: this.reconnectionToken.split(":")[1],
                skipHandshake: true
                // we already applied the handshake on first join
              });
            } catch (e) {
              this.retryReconnection();
            }
          }, delay);
        }
      };
      _lastPingTime = new WeakMap();
      _pingCallback = new WeakMap();
      _nextRequestId = new WeakMap();
      _pending = new WeakMap();
      _input = new WeakMap();
      _lastUnreliableSeq = new WeakMap();
      _Room_instances = new WeakSet();
      /** Next correlation id (uint32) for a round-trip. @internal */
      mintRequestId_fn = function() {
        const id = __privateGet(this, _nextRequestId);
        __privateSet(this, _nextRequestId, __privateGet(this, _nextRequestId) + 1 >>> 0);
        return id;
      };
      /** Encode a {@link Protocol.ROOM_REQUEST} frame (shared by `request` + `sendRequest`).
       *  The returned buffer aliases `sharedBuffer` for the payload-less case, so
       *  it must be transmitted (or copied) before the next encode. @internal */
      encodeRequestFrame_fn = function(requestId, messageType, payload) {
        const it = { offset: 1 };
        this.sharedBuffer[0] = Protocol.ROOM_REQUEST;
        encode.number(this.sharedBuffer, requestId, it);
        if (typeof messageType === "string") {
          encode.string(this.sharedBuffer, messageType, it);
        } else {
          encode.number(this.sharedBuffer, messageType, it);
        }
        const headerLength = it.offset;
        if (payload !== void 0) {
          const data = this.packr.pack(payload, RESERVE_START_SPACE | headerLength);
          data.set(this.sharedBuffer.subarray(0, headerLength), 0);
          return data;
        }
        return this.sharedBuffer.subarray(0, headerLength);
      };
      rejectAllPending_fn = function(reason) {
        if (__privateGet(this, _pending).size === 0) {
          return;
        }
        for (const entry of __privateGet(this, _pending).values()) {
          entry.onClose?.(reason);
        }
        __privateGet(this, _pending).clear();
      };
      /** Decode + dispatch a single protocol frame. */
      dispatchFrame_fn = function(buffer2) {
        var _a8;
        const it = { offset: 1 };
        const rawByte = buffer2[0];
        const code = rawByte & PROTOCOL_CODE_MASK;
        if (rawByte & ProtocolModifier.TIMED) {
          const sNow = decode.uint32(buffer2, it);
          const inputSeq = decode.uint32(buffer2, it);
          const rttSample = __privateGet(this, _input) ? __privateGet(this, _input).ackInput(inputSeq) : -1;
          this.clock.sample(sNow, rttSample);
        }
        if (code === Protocol.JOIN_ROOM) {
          const reconnectionToken = decode.utf8Read(buffer2, it, buffer2[it.offset++]);
          this.serializerId = decode.utf8Read(buffer2, it, buffer2[it.offset++]);
          if (!this.serializer) {
            const serializer = getSerializer(this.serializerId);
            this.serializer = new serializer();
          }
          const stateReflectionLen = decode.number(buffer2, it);
          if (stateReflectionLen > 0 && this.serializer.handshake) {
            const stateReflectionEnd = it.offset + stateReflectionLen;
            this.serializer.handshake(buffer2.subarray(0, stateReflectionEnd), it);
            it.offset = stateReflectionEnd;
          }
          while (it.offset < buffer2.byteLength) {
            const tag = buffer2[it.offset++];
            const sectionLen = decode.number(buffer2, it);
            const sectionEnd = it.offset + sectionLen;
            if (tag === HandshakeSection.INPUT_REFLECTION) {
              (__privateGet(this, _input) ?? __privateSet(this, _input, new RoomInput(this))).applyReflection(buffer2, it, sectionEnd);
            } else if (tag === HandshakeSection.INPUT_OPTIONS) {
              (__privateGet(this, _input) ?? __privateSet(this, _input, new RoomInput(this))).applyOptions(buffer2, it);
            }
            it.offset = sectionEnd;
          }
          const patchRate = __privateGet(this, _input)?.patchRate;
          if (patchRate !== void 0) {
            this.clock.setPatchInterval?.(patchRate);
          }
          try {
            if (this.joinedAtTime === 0) {
              this.joinedAtTime = Date.now();
              this.onJoin.invoke();
            } else {
              console.info(`[Colyseus reconnection]: ${String.fromCodePoint(9989)} reconnection successful!`);
              this.reconnection.isReconnecting = false;
              this.onReconnect.invoke();
            }
          } finally {
            this.reconnectionToken = `${this.roomId}:${reconnectionToken}`;
            this.sharedBuffer[0] = Protocol.JOIN_ROOM;
            this.connection.send(this.sharedBuffer.subarray(0, 1));
            if (this.reconnection.enqueuedMessages.length > 0) {
              for (const message of this.reconnection.enqueuedMessages) {
                this.connection.send(message.data);
              }
              this.reconnection.enqueuedMessages = [];
            }
            if (this.leaving) {
              this.leave();
            }
          }
        } else if (code === Protocol.ERROR) {
          const code2 = decode.number(buffer2, it);
          const message = decode.string(buffer2, it);
          this.onError.invoke(code2, message);
        } else if (code === Protocol.LEAVE_ROOM) {
          this.leave();
        } else if (code === Protocol.ROOM_STATE) {
          __privateSet(this, _lastUnreliableSeq, 0);
          this.serializer.setState(buffer2, it);
          this.onStateChange.invoke(this.serializer.getState());
        } else if (code === Protocol.ROOM_STATE_PATCH) {
          if (rawByte & ProtocolModifier.UNRELIABLE) {
            const seq = decode.uint16(buffer2, it);
            if (seq - __privateGet(this, _lastUnreliableSeq) << 16 >> 16 <= 0) {
              return;
            }
            __privateSet(this, _lastUnreliableSeq, seq);
          }
          this.serializer.patch(buffer2, it);
          this.onStateChange.invoke(this.serializer.getState());
        } else if (code === Protocol.ROOM_DATA) {
          const type2 = decode.stringCheck(buffer2, it) ? decode.string(buffer2, it) : decode.number(buffer2, it);
          const message = buffer2.byteLength > it.offset ? unpack(buffer2, { start: it.offset }) : void 0;
          this.dispatchMessage(type2, message);
        } else if (code === Protocol.ROOM_DATA_BYTES) {
          const type2 = decode.stringCheck(buffer2, it) ? decode.string(buffer2, it) : decode.number(buffer2, it);
          this.dispatchMessage(type2, buffer2.subarray(it.offset));
        } else if (code === Protocol.ROOM_RESPONSE) {
          const requestId = decode.number(buffer2, it);
          const status = buffer2[it.offset++];
          const payload = buffer2.byteLength > it.offset ? unpack(buffer2, { start: it.offset }) : void 0;
          const entry = __privateGet(this, _pending).get(requestId);
          if (entry !== void 0) {
            __privateGet(this, _pending).delete(requestId);
            entry.onReply(status === ResponseStatus.OK, payload, status === ResponseStatus.ERROR);
          }
        } else if (code === Protocol.PING) {
          (_a8 = __privateGet(this, _pingCallback)) == null ? void 0 : _a8.call(this, Math.round(now() - __privateGet(this, _lastPingTime)));
          __privateSet(this, _pingCallback, void 0);
        }
      };
      /**
       * Default time (ms) a `room.request()` / `room.send(..., callback)` waits
       * for a reply before rejecting. Class-level default — tune globally via
       * `Room.defaultRequestTimeout = ms`; override per-call with the `timeout` option.
       */
      __publicField(_Room, "defaultRequestTimeout", 1e4);
      Room = _Room;
    }
  });

  // node_modules/@colyseus/sdk/build/fetchXHR.mjs
  function xhrFetch(url, init) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const method = init?.method || "GET";
      xhr.open(method, url.toString());
      xhr.withCredentials = init?.credentials === "include";
      if (init?.headers) {
        const headers = init.headers instanceof Headers ? init.headers : new Headers(init.headers);
        headers.forEach((value, key) => {
          xhr.setRequestHeader(key, value);
        });
      }
      xhr.onload = () => {
        const headers = new Headers();
        const rawHeaders = xhr.getAllResponseHeaders().trim();
        if (rawHeaders) {
          for (const line of rawHeaders.split(/[\r\n]+/)) {
            const idx = line.indexOf(": ");
            if (idx > 0) {
              headers.append(line.substring(0, idx), line.substring(idx + 2));
            }
          }
        }
        const responseBody = xhr.response ?? xhr.responseText;
        resolve(new XHRResponse(responseBody, {
          status: xhr.status,
          statusText: xhr.statusText,
          headers
        }));
      };
      xhr.onerror = () => reject(new TypeError("Network request failed"));
      xhr.ontimeout = () => reject(new TypeError("Network request timed out"));
      xhr.send(init?.body ?? null);
    });
  }
  var XHRResponse;
  var init_fetchXHR = __esm({
    "node_modules/@colyseus/sdk/build/fetchXHR.mjs"() {
      XHRResponse = class {
        constructor(body, init) {
          __publicField(this, "status");
          __publicField(this, "statusText");
          __publicField(this, "headers");
          __publicField(this, "ok");
          __publicField(this, "body");
          this.body = body;
          this.status = init.status;
          this.statusText = init.statusText;
          this.headers = init.headers;
          this.ok = init.status >= 200 && init.status < 300;
        }
        async json() {
          return typeof this.body === "string" ? JSON.parse(this.body) : this.body;
        }
        async text() {
          return typeof this.body === "string" ? this.body : JSON.stringify(this.body);
        }
        async blob() {
          return new Blob([this.body]);
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/HTTP.mjs
  function isJSONSerializable(value) {
    if (value === void 0) {
      return false;
    }
    const t2 = typeof value;
    if (t2 === "string" || t2 === "number" || t2 === "boolean" || t2 === null) {
      return true;
    }
    if (t2 !== "object") {
      return false;
    }
    if (Array.isArray(value)) {
      return true;
    }
    if (value.buffer) {
      return false;
    }
    return value.constructor && value.constructor.name === "Object" || typeof value.toJSON === "function";
  }
  function getURLWithQueryParams(url, option) {
    const { params, query } = option || {};
    const [urlPath, urlQuery] = url.split("?");
    let path = urlPath;
    if (params) {
      if (Array.isArray(params)) {
        const paramPaths = path.split("/").filter((p) => p.startsWith(":"));
        for (const [index, key] of paramPaths.entries()) {
          const value = params[index];
          path = path.replace(key, value);
        }
      } else {
        for (const [key, value] of Object.entries(params)) {
          path = path.replace(`:${key}`, String(value));
        }
      }
    }
    const queryParams = new URLSearchParams(urlQuery);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value == null)
          continue;
        queryParams.set(key, String(value));
      }
    }
    let queryParamString = queryParams.toString();
    queryParamString = queryParamString.length > 0 ? `?${queryParamString}`.replace(/\+/g, "%20") : "";
    return `${path}${queryParamString}`;
  }
  var HTTP;
  var init_HTTP = __esm({
    "node_modules/@colyseus/sdk/build/HTTP.mjs"() {
      init_Errors();
      init_fetchXHR();
      HTTP = class {
        constructor(sdk, baseOptions, fetchFn) {
          __publicField(this, "authToken");
          __publicField(this, "options");
          __publicField(this, "sdk");
          __publicField(this, "_fetchFn");
          // alias "del()" to "delete()"
          __publicField(this, "del", this.delete);
          this.sdk = sdk;
          this.options = baseOptions;
          this._fetchFn = fetchFn;
        }
        /**
         * Lazily resolve the fetch implementation.
         * Falls back to XMLHttpRequest when fetch is unavailable (e.g. Cocos Creator Native).
         */
        get fetchFn() {
          if (!this._fetchFn) {
            this._fetchFn = typeof globalThis.fetch !== "undefined" ? globalThis.fetch.bind(globalThis) : xhrFetch;
          }
          return this._fetchFn;
        }
        async request(method, path, options) {
          return this.executeRequest(method, path, options);
        }
        get(path, options) {
          return this.request("GET", path, options);
        }
        post(path, options) {
          return this.request("POST", path, options);
        }
        delete(path, options) {
          return this.request("DELETE", path, options);
        }
        patch(path, options) {
          return this.request("PATCH", path, options);
        }
        put(path, options) {
          return this.request("PUT", path, options);
        }
        async executeRequest(method, path, requestOptions) {
          let body = this.options.body ? { ...this.options.body, ...requestOptions?.body || {} } : requestOptions?.body;
          const query = this.options.query ? { ...this.options.query, ...requestOptions?.query || {} } : requestOptions?.query;
          const params = this.options.params ? { ...this.options.params, ...requestOptions?.params || {} } : requestOptions?.params;
          const headers = new Headers(this.options.headers ? { ...this.options.headers, ...requestOptions?.headers || {} } : requestOptions?.headers);
          if (this.authToken && !headers.has("authorization")) {
            headers.set("authorization", `Bearer ${this.authToken}`);
          }
          if (isJSONSerializable(body) && typeof body === "object" && body !== null) {
            if (!headers.has("content-type")) {
              headers.set("content-type", "application/json");
            }
            for (const [key, value] of Object.entries(body)) {
              if (value instanceof Date) {
                body[key] = value.toISOString();
              }
            }
            body = JSON.stringify(body);
          }
          const mergedOptions = {
            credentials: requestOptions?.credentials || "include",
            ...this.options,
            ...requestOptions,
            query,
            params,
            headers,
            body,
            method
          };
          const url = getURLWithQueryParams(this.sdk["getHttpEndpoint"](path.toString()), mergedOptions);
          let raw;
          try {
            raw = await this.fetchFn(url, mergedOptions);
          } catch (err) {
            if (err.name === "AbortError") {
              throw err;
            }
            const networkError = new ServerError(err.cause?.code || err.code, err.message);
            networkError.response = raw;
            networkError.cause = err.cause;
            throw networkError;
          }
          const contentType = raw.headers.get("content-type");
          let data;
          if (contentType?.includes("json")) {
            data = await raw.json();
          } else if (contentType?.includes("text")) {
            data = await raw.text();
          } else {
            data = await raw.blob();
          }
          if (!raw.ok) {
            throw new ServerError(raw.status, data.message ?? data.error ?? raw.statusText, {
              headers: raw.headers,
              status: raw.status,
              response: raw,
              data
            });
          }
          return {
            raw,
            data,
            headers: raw.headers,
            status: raw.status,
            statusText: raw.statusText
          };
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/Storage.mjs
  function getStorage() {
    if (!storage) {
      try {
        storage = typeof cc !== "undefined" && cc.sys && cc.sys.localStorage ? cc.sys.localStorage : window.localStorage;
      } catch (e) {
      }
    }
    if (!storage && typeof globalThis.indexedDB !== "undefined") {
      storage = new IndexedDBStorage();
    }
    if (!storage) {
      storage = {
        cache: {},
        setItem: function(key, value) {
          this.cache[key] = value;
        },
        getItem: function(key) {
          return this.cache[key];
        },
        removeItem: function(key) {
          delete this.cache[key];
        }
      };
    }
    return storage;
  }
  function setItem(key, value) {
    bestEffort(() => getStorage().setItem(key, value));
  }
  function removeItem(key) {
    bestEffort(() => getStorage().removeItem(key));
  }
  function getItem(key, callback) {
    const value = getStorage().getItem(key);
    if (typeof Promise === "undefined" || // old browsers
    !(value instanceof Promise)) {
      callback(value);
    } else {
      value.then((id) => callback(id), noop);
    }
  }
  function bestEffort(write) {
    try {
      const pending = write();
      if (pending instanceof Promise) {
        pending.catch(noop);
      }
    } catch (e) {
    }
  }
  function noop() {
  }
  var storage, IndexedDBStorage;
  var init_Storage = __esm({
    "node_modules/@colyseus/sdk/build/Storage.mjs"() {
      IndexedDBStorage = class {
        constructor() {
          __publicField(this, "dbPromise", new Promise((resolve, reject) => {
            const request = indexedDB.open("_colyseus_storage", 1);
            request.onupgradeneeded = () => request.result.createObjectStore("store");
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          }));
        }
        async tx(mode, fn) {
          const db = await this.dbPromise;
          const store = db.transaction("store", mode).objectStore("store");
          return fn(store);
        }
        setItem(key, value) {
          return this.tx("readwrite", (store) => store.put(value, key)).then();
        }
        async getItem(key) {
          const request = await this.tx("readonly", (store) => store.get(key));
          return new Promise((resolve, reject) => {
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          });
        }
        removeItem(key) {
          return this.tx("readwrite", (store) => store.delete(key)).then();
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/Auth.mjs
  var __initialized, __signInWindow, __events, Auth;
  var init_Auth = __esm({
    "node_modules/@colyseus/sdk/build/Auth.mjs"() {
      init_Storage();
      init_nanoevents();
      Auth = class {
        constructor(http) {
          __publicField(this, "settings", {
            path: "/auth",
            key: "colyseus-auth-token"
          });
          __privateAdd(this, __initialized, false);
          __privateAdd(this, __signInWindow, null);
          __privateAdd(this, __events, createNanoEvents());
          __publicField(this, "http");
          this.http = http;
          getItem(this.settings.key, (token) => this.token = token);
        }
        set token(token) {
          this.http.authToken = token;
        }
        get token() {
          return this.http.authToken;
        }
        onChange(callback) {
          const unbindChange = __privateGet(this, __events).on("change", callback);
          if (!__privateGet(this, __initialized)) {
            this.getUserData().then((userData) => {
              this.emitChange({ ...userData, token: this.token });
            }).catch((e) => {
              this.emitChange({ user: null, token: void 0 });
            });
          }
          __privateSet(this, __initialized, true);
          return unbindChange;
        }
        async getUserData() {
          if (this.token) {
            return (await this.http.get(`${this.settings.path}/userdata`)).data;
          } else {
            throw new Error("missing auth.token");
          }
        }
        async registerWithEmailAndPassword(email, password, options) {
          const data = (await this.http.post(`${this.settings.path}/register`, {
            body: { email, password, options }
          })).data;
          this.emitChange(data);
          return data;
        }
        async signInWithEmailAndPassword(email, password) {
          const data = (await this.http.post(`${this.settings.path}/login`, {
            body: { email, password }
          })).data;
          this.emitChange(data);
          return data;
        }
        async signInAnonymously(options) {
          const data = (await this.http.post(`${this.settings.path}/anonymous`, {
            body: { options }
          })).data;
          this.emitChange(data);
          return data;
        }
        async sendPasswordResetEmail(email) {
          return (await this.http.post(`${this.settings.path}/forgot-password`, {
            body: { email }
          })).data;
        }
        async signInWithProvider(providerName, settings = {}) {
          return new Promise((resolve, reject) => {
            const w = settings.width || 480;
            const h = settings.height || 768;
            const upgradingToken = this.token ? `?token=${this.token}` : "";
            const title = `Login with ${providerName[0].toUpperCase() + providerName.substring(1)}`;
            const url = this.http["sdk"]["getHttpEndpoint"](`${settings.prefix || `${this.settings.path}/provider`}/${providerName}${upgradingToken}`);
            const left = screen.width / 2 - w / 2;
            const top = screen.height / 2 - h / 2;
            __privateSet(this, __signInWindow, window.open(url, title, "toolbar=no, location=no, directories=no, status=no, menubar=no, scrollbars=no, resizable=no, copyhistory=no, width=" + w + ", height=" + h + ", top=" + top + ", left=" + left));
            const onMessage = (event) => {
              if (event.data.user === void 0 && event.data.token === void 0) {
                return;
              }
              clearInterval(rejectionChecker);
              __privateGet(this, __signInWindow)?.close();
              __privateSet(this, __signInWindow, null);
              window.removeEventListener("message", onMessage);
              if (event.data.error !== void 0) {
                const err = new Error(String(event.data.error));
                err.code = event.data.error;
                if (event.data.reason !== void 0) {
                  err.reason = event.data.reason;
                }
                if (event.data.until !== void 0) {
                  err.until = event.data.until;
                }
                reject(err);
              } else {
                resolve(event.data);
                this.emitChange(event.data);
              }
            };
            const rejectionChecker = setInterval(() => {
              if (!__privateGet(this, __signInWindow) || __privateGet(this, __signInWindow).closed) {
                __privateSet(this, __signInWindow, null);
                reject("cancelled");
                window.removeEventListener("message", onMessage);
              }
            }, 200);
            window.addEventListener("message", onMessage);
          });
        }
        async signOut() {
          this.emitChange({ user: null, token: null });
        }
        emitChange(authData) {
          if (authData.token !== void 0) {
            this.token = authData.token;
            if (authData.token === null) {
              removeItem(this.settings.key);
            } else {
              setItem(this.settings.key, authData.token);
            }
          }
          __privateGet(this, __events).emit("change", authData);
        }
      };
      __initialized = new WeakMap();
      __signInWindow = new WeakMap();
      __events = new WeakMap();
    }
  });

  // node_modules/@colyseus/sdk/build/3rd_party/discord.mjs
  function discordURLBuilder(url) {
    const localHostname = window?.location?.hostname || "localhost";
    const remoteHostnameSplitted = url.hostname.split(".");
    const subdomain = !url.hostname.includes("trycloudflare.com") && // ignore cloudflared subdomains
    !url.hostname.includes("discordsays.com") && // ignore discordsays.com subdomains
    remoteHostnameSplitted.length > 2 ? `/${remoteHostnameSplitted[0]}` : "";
    return url.pathname.startsWith("/.proxy") ? `${url.protocol}//${localHostname}${subdomain}${url.pathname}${url.search}` : `${url.protocol}//${localHostname}/.proxy/colyseus${subdomain}${url.pathname}${url.search}`;
  }
  var init_discord = __esm({
    "node_modules/@colyseus/sdk/build/3rd_party/discord.mjs"() {
    }
  });

  // node_modules/@colyseus/sdk/build/Client.mjs
  var DEFAULT_ENDPOINT, _ColyseusSDK, ColyseusSDK, Client;
  var init_Client = __esm({
    "node_modules/@colyseus/sdk/build/Client.mjs"() {
      init_build();
      init_Errors();
      init_Room();
      init_HTTP();
      init_Auth();
      init_Connection();
      init_discord();
      init_debug_channel();
      DEFAULT_ENDPOINT = typeof window !== "undefined" && typeof window?.location?.hostname !== "undefined" ? `${window.location.protocol.replace("http", "ws")}//${window.location.hostname}${window.location.port && `:${window.location.port}`}` : "ws://127.0.0.1:2567";
      _ColyseusSDK = class _ColyseusSDK {
        constructor(settings = DEFAULT_ENDPOINT, options) {
          /**
           * The HTTP client to make requests to the server.
           */
          __publicField(this, "http");
          /**
           * The authentication module to authenticate into requests and rooms.
           */
          __publicField(this, "auth");
          /**
           * The settings used to connect to the server.
           */
          __publicField(this, "settings");
          __publicField(this, "urlBuilder");
          if (typeof settings === "string") {
            const url = settings.startsWith("/") ? new URL(settings, DEFAULT_ENDPOINT) : new URL(settings);
            const secure = url.protocol === "https:" || url.protocol === "wss:";
            const port = Number(url.port || (secure ? 443 : 80));
            this.settings = {
              hostname: url.hostname,
              pathname: url.pathname,
              port,
              secure,
              searchParams: url.searchParams.toString() || void 0
            };
          } else {
            if (settings.port === void 0) {
              settings.port = settings.secure ? 443 : 80;
            }
            if (settings.pathname === void 0) {
              settings.pathname = "";
            }
            this.settings = settings;
          }
          if (this.settings.pathname.endsWith("/")) {
            this.settings.pathname = this.settings.pathname.slice(0, -1);
          }
          if (options?.protocol) {
            this.settings.protocol = options.protocol;
          }
          this.http = new HTTP(this, {
            headers: options?.headers || {}
          }, options?.fetchFn);
          this.auth = new Auth(this.http);
          this.urlBuilder = options?.urlBuilder;
          if (!this.urlBuilder && typeof window !== "undefined" && window?.location?.hostname?.includes("discordsays.com")) {
            this.urlBuilder = discordURLBuilder;
            console.log("Colyseus SDK: Discord Embedded SDK detected. Using custom URL builder.");
          }
        }
        /**
         * Select the endpoint with the lowest latency.
         * @param endpoints Array of endpoints to select from.
         * @param options Client options.
         * @param latencyOptions Latency measurement options (protocol, pingCount, timeout) — forwarded to each {@link getLatency} call.
         * @returns The client with the lowest latency.
         */
        static async selectByLatency(endpoints, options, latencyOptions = {}) {
          const clients = endpoints.map((endpoint) => new _ColyseusSDK(endpoint, options));
          const latencies = (await Promise.allSettled(clients.map((client, index) => client.getLatency(latencyOptions).then((latency) => {
            const settings = clients[index].settings;
            console.log(`\u{1F6DC} Endpoint Latency: ${latency}ms - ${settings.hostname}:${settings.port}${settings.pathname}`);
            return [index, latency];
          })))).filter((result) => result.status === "fulfilled").map((result) => result.value);
          if (latencies.length === 0) {
            throw new Error("All endpoints failed to respond");
          }
          return clients[latencies.sort((a, b) => a[1] - b[1])[0][0]];
        }
        // Implementation
        async joinOrCreate(roomName, options = {}, rootSchema) {
          return await this.createMatchMakeRequest("joinOrCreate", roomName, options, rootSchema);
        }
        // Implementation
        async create(roomName, options = {}, rootSchema) {
          return await this.createMatchMakeRequest("create", roomName, options, rootSchema);
        }
        // Implementation
        async join(roomName, options = {}, rootSchema) {
          return await this.createMatchMakeRequest("join", roomName, options, rootSchema);
        }
        // Implementation
        async joinById(roomId, options = {}, rootSchema) {
          return await this.createMatchMakeRequest("joinById", roomId, options, rootSchema);
        }
        // Implementation
        async reconnect(reconnectionToken, rootSchema) {
          if (typeof reconnectionToken === "string" && typeof rootSchema === "string") {
            throw new Error("DEPRECATED: .reconnect() now only accepts 'reconnectionToken' as argument.\nYou can get this token from previously connected `room.reconnectionToken`");
          }
          const [roomId, token] = reconnectionToken.split(":");
          if (!roomId || !token) {
            throw new Error("Invalid reconnection token format.\nThe format should be roomId:reconnectionToken");
          }
          return await this.createMatchMakeRequest("reconnect", roomId, { reconnectionToken: token }, rootSchema);
        }
        async consumeSeatReservation(response, rootSchema) {
          const room = this.createRoom(response.name, rootSchema);
          room.roomId = response.roomId;
          room.sessionId = response.sessionId;
          const options = { sessionId: room.sessionId };
          if (response.reconnectionToken) {
            options.reconnectionToken = response.reconnectionToken;
          }
          room.connect(
            this.buildEndpoint(response, options),
            // `protocol` lives on client settings, not the matchmake response — inject it so
            // Room.connect picks the right transport. Without this it silently falls back to ws.
            { ...response, protocol: this.settings.protocol },
            this.http.options.headers
          );
          return new Promise((resolve, reject) => {
            const onError = (code, message) => reject(new ServerError(code, message));
            room.onError.once(onError);
            room["onJoin"].once(() => {
              room.onError.remove(onError);
              publishDebug("room", room);
              resolve(room);
            });
          });
        }
        /**
         * Create a new connection with the server, and measure the latency.
         *
         * Always settles: resolves with the (average) round-trip time, or rejects on
         * connection error, server-side close before all pongs arrive, or timeout.
         *
         * @param options Latency measurement options (protocol, pingCount, timeout).
         */
        getLatency(options = {}) {
          const protocol = options.protocol ?? "ws";
          const pingCount = options.pingCount ?? 1;
          const timeout = options.timeout ?? 1500;
          return new Promise((resolve, reject) => {
            const conn = new Connection(protocol);
            const latencies = [];
            let pingStart = 0;
            let settled = false;
            let timeoutId;
            const settle = (run) => {
              if (settled) {
                return;
              }
              settled = true;
              clearTimeout(timeoutId);
              try {
                conn.close();
              } catch (e) {
              }
              run();
            };
            const fail = (message) => settle(() => reject(new ServerError(CloseCode.ABNORMAL_CLOSURE, `Failed to get latency: ${message}`)));
            timeoutId = setTimeout(() => fail(`timed out after ${timeout}ms`), timeout);
            conn.events.onopen = () => {
              pingStart = Date.now();
              conn.send(new Uint8Array([Protocol.PING]));
            };
            conn.events.onmessage = (_) => {
              latencies.push(Date.now() - pingStart);
              if (latencies.length < pingCount) {
                pingStart = Date.now();
                conn.send(new Uint8Array([Protocol.PING]));
              } else {
                const average = latencies.reduce((sum, l) => sum + l, 0) / latencies.length;
                settle(() => resolve(average));
              }
            };
            conn.events.onclose = (event) => fail(`connection closed${event?.code ? ` (${event.code})` : ""}${event?.reason ? `: ${event.reason}` : ""}`);
            conn.events.onerror = (event) => fail(event.message);
            try {
              conn.connect(this.getHttpEndpoint());
            } catch (e) {
              fail(e?.message ?? "failed to connect");
            }
          });
        }
        async createMatchMakeRequest(method, roomName, options = {}, rootSchema) {
          try {
            if (!roomName) {
              throw new Error("Must provide a room name");
            }
            const httpResponse = await this.http.post(`/matchmake/${method}/${roomName}`, {
              headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
              },
              body: options
            });
            const response = httpResponse.data;
            if (method === "reconnect") {
              response.reconnectionToken = options.reconnectionToken;
            }
            return await this.consumeSeatReservation(response, rootSchema);
          } catch (error) {
            if (error instanceof ServerError) {
              const code = typeof error.data?.code === "number" ? error.data.code : error.code;
              throw new MatchMakeError(error.message, code);
            }
            throw error;
          }
        }
        createRoom(roomName, rootSchema) {
          return new Room(roomName, rootSchema);
        }
        buildEndpoint(seatReservation, options = {}) {
          let protocol = this.settings.protocol || "ws";
          let searchParams = this.settings.searchParams || "";
          if (this.http.authToken) {
            options["_authToken"] = this.http.authToken;
          }
          for (const name in options) {
            if (!options.hasOwnProperty(name)) {
              continue;
            }
            searchParams += (searchParams ? "&" : "") + `${name}=${options[name]}`;
          }
          if (protocol === "h3") {
            protocol = "http";
          }
          let endpoint = this.settings.secure ? `${protocol}s://` : `${protocol}://`;
          if (seatReservation.publicAddress) {
            endpoint += `${seatReservation.publicAddress}`;
          } else {
            endpoint += `${this.settings.hostname}${this.getEndpointPort()}${this.settings.pathname}`;
          }
          const endpointURL = `${endpoint}/${seatReservation.processId}/${seatReservation.roomId}?${searchParams}`;
          return this.urlBuilder ? this.urlBuilder(new URL(endpointURL)) : endpointURL;
        }
        getHttpEndpoint(segments = "") {
          const path = segments.startsWith("/") ? segments : `/${segments}`;
          let endpointURL = `${this.settings.secure ? "https" : "http"}://${this.settings.hostname}${this.getEndpointPort()}${this.settings.pathname}${path}`;
          if (this.settings.searchParams) {
            endpointURL += `?${this.settings.searchParams}`;
          }
          return this.urlBuilder ? this.urlBuilder(new URL(endpointURL)) : endpointURL;
        }
        getEndpointPort() {
          return this.settings.port !== 80 && this.settings.port !== 443 ? `:${this.settings.port}` : "";
        }
      };
      __publicField(_ColyseusSDK, "VERSION", "0.18");
      ColyseusSDK = _ColyseusSDK;
      Client = ColyseusSDK;
    }
  });

  // node_modules/@colyseus/sdk/build/serializer/NoneSerializer.mjs
  var NoneSerializer;
  var init_NoneSerializer = __esm({
    "node_modules/@colyseus/sdk/build/serializer/NoneSerializer.mjs"() {
      NoneSerializer = class {
        setState(rawState) {
        }
        getState() {
          return null;
        }
        patch(patches) {
        }
        teardown() {
        }
        handshake(bytes) {
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/predict/predictedEvents.mjs
  function buildClockConfig(clock, ttlMs) {
    return {
      now: () => clock?.serverNow() ?? performance.now(),
      ttlMs: typeof ttlMs === "function" ? () => ttlMs(clock?.smoothedRtt() ?? 0) : ttlMs
    };
  }
  var DEFAULT_TTL_POLICY, PredictedEvents;
  var init_predictedEvents = __esm({
    "node_modules/@colyseus/sdk/build/predict/predictedEvents.mjs"() {
      DEFAULT_TTL_POLICY = (rtt) => Math.max(rtt * 2, 600);
      PredictedEvents = class _PredictedEvents {
        constructor() {
          __publicField(this, "entries", /* @__PURE__ */ new Map());
          /** Keys marked server-confirmed via a handle's `accept()` — exempt from TTL
           *  eviction while the authoritative schema change is still in flight. */
          __publicField(this, "accepted", /* @__PURE__ */ new Set());
          __publicField(this, "cfg", {});
          /** Set when {@link dispose} is called — a driver auto-pruning this store
           *  (the channel/spawn surface wrapping it) drops a `dead` child on its
           *  next tick. */
          __publicField(this, "dead", false);
        }
        /**
         * Room-aware factory. Auto-binds `now()` to `room.clock.serverNow()` and
         * wires the optional dynamic-TTL policy with the room's `smoothedRtt()`.
         * Equivalent to `new PredictedEvents() + configure({...})` but one line.
         *
         * Defaults to {@link DEFAULT_TTL_POLICY} (`max(2 × rtt, 600ms)`) when
         * `opts.ttlMs` is omitted — suitable for most optimistic predictions.
         *
         * Use this when you can instantiate after the room is available. For
         * module-load-time declarations (when the room doesn't exist yet),
         * prefer `new PredictedEvents() + configure(...)` instead.
         */
        static get(room, opts = {}) {
          const pe = new _PredictedEvents();
          pe.configure(buildClockConfig(room.clock ?? null, opts.ttlMs ?? DEFAULT_TTL_POLICY));
          if (opts.onReject) {
            pe.configure({ onReject: opts.onReject });
          }
          return pe;
        }
        /** Bind/override default providers for `predict()` and `prune()`. Call
         *  once after the room (and clock) is available; subsequent calls merge.
         *  Per-call args still take precedence over the configured providers. */
        configure(cfg) {
          this.cfg = { ...this.cfg, ...cfg };
        }
        /** Record an optimistic prediction. `at` defaults to the configured
         *  `now()` provider, falling back to `performance.now()`. Returns a handle to
         *  roll it back ({@link PredictedEventHandle.cancel}) or protect it
         *  ({@link PredictedEventHandle.accept}). */
        predict(key, at) {
          this.entries.set(key, at ?? this.cfg.now?.() ?? performance.now());
          return {
            key,
            cancel: () => {
              this.entries.delete(key);
              this.accepted.delete(key);
            },
            accept: () => {
              if (this.entries.has(key)) {
                this.accepted.add(key);
              }
            }
          };
        }
        /** Is there an unconfirmed prediction for this key? */
        has(key) {
          return this.entries.has(key);
        }
        /** The server confirmed the prediction (or the caller wants to drop it). */
        confirm(key) {
          this.entries.delete(key);
          this.accepted.delete(key);
        }
        /** The server overruled this prediction — drop it now and fire `onReject`
         *  (immediate mispredict, vs `confirm`'s silent correct-prediction drop). */
        reject(key) {
          if (this.entries.delete(key)) {
            this.accepted.delete(key);
            this.cfg.onReject?.(key);
          }
        }
        /** Drop entries older than `ttlMs` — they're mispredictions the server
         *  didn't agree with. `now` defaults to the configured `now()` provider;
         *  `ttlMs` defaults to the configured policy (number or function). */
        prune(now2, ttlMs) {
          const t2 = now2 ?? this.cfg.now?.() ?? performance.now();
          const policy = this.cfg.ttlMs;
          const ttl = ttlMs ?? (typeof policy === "function" ? policy() : policy) ?? Infinity;
          for (const [k, at] of this.entries) {
            if (this.accepted.has(k)) {
              continue;
            }
            if (t2 - at > ttl) {
              this.entries.delete(k);
              this.cfg.onReject?.(k);
            }
          }
        }
        /** Drop everything. */
        clear() {
          this.entries.clear();
          this.accepted.clear();
        }
        get size() {
          return this.entries.size;
        }
        /** Stop being auto-pruned by the owning Predict and drop all entries. */
        dispose() {
          this.dead = true;
          this.entries.clear();
          this.accepted.clear();
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/predict/drift.mjs
  function newDrift() {
    return { ema: 0, peak: 0 };
  }
  function updateDrift(d, mag) {
    d.ema += (mag - d.ema) * DRIFT_EMA_ALPHA;
    d.peak = Math.max(mag, d.peak * DRIFT_PEAK_DECAY);
  }
  function resetDrift(d) {
    d.ema = 0;
    d.peak = 0;
  }
  function classifyDrift(d, tolerance) {
    const floor = tolerance !== void 0 && tolerance > FLOAT_NOISE ? tolerance : FLOAT_NOISE;
    if (d.ema >= floor) {
      return "diverging";
    }
    if (d.peak >= floor) {
      return "jitter";
    }
    return "matched";
  }
  var DRIFT_EMA_ALPHA, DRIFT_PEAK_DECAY, FLOAT_NOISE;
  var init_drift = __esm({
    "node_modules/@colyseus/sdk/build/predict/drift.mjs"() {
      DRIFT_EMA_ALPHA = 0.1;
      DRIFT_PEAK_DECAY = 0.9;
      FLOAT_NOISE = 1e-3;
    }
  });

  // node_modules/@colyseus/sdk/build/predict/divergence.mjs
  function diagnosticsActive() {
    return debugOverlayActive();
  }
  function warnReadBeforePump() {
    console.warn(`@colyseus/sdk predict: a predicted value was read BEFORE this frame's input.send() calls. Reads between predict.tick() and the frame's sends are one fixed step stale and stutter on late frames. Send the frame's due inputs right after predict.tick(now) \u2014 tick and pump in your earliest per-frame callback, before anything reads value()/pose(). For game logic (zone checks, hit-reg) read .state/.world instead. See PREDICTION.md \xA74 (frame order).`);
  }
  function warnDivergence(acked, lastCorrection, ema, tolerance) {
    const t2 = now();
    if (t2 - _lastWarnAt < WARN_THROTTLE_MS) {
      return;
    }
    _lastWarnAt = t2;
    let worst = "";
    let worstAbs = -1;
    for (const f in lastCorrection) {
      const v = lastCorrection[f];
      const a = v < 0 ? -v : v;
      if (a > worstAbs) {
        worstAbs = a;
        worst = f;
      }
    }
    const delta = worst ? lastCorrection[worst] : ema;
    console.warn(`@colyseus/sdk predict: prediction is diverging at input seq ${acked} \u2014 rolling drift ${ema.toFixed(3)} \u2265 tolerance ${tolerance}; "${worst}" currently off by ${delta.toFixed(3)}. Most likely the client and server simulations disagree: a different fixed dt, mismatched constants, a step function that isn't shared, or an input the server skipped. See PREDICTION.md \xA75 (Determinism).`);
  }
  var _lastWarnAt, WARN_THROTTLE_MS;
  var init_divergence = __esm({
    "node_modules/@colyseus/sdk/build/predict/divergence.mjs"() {
      init_utils();
      init_debug_channel();
      _lastWarnAt = -Infinity;
      WARN_THROTTLE_MS = 1e3;
    }
  });

  // node_modules/@colyseus/sdk/build/predict/rollback.mjs
  function isReplaying() {
    return replayDepth > 0;
  }
  var MemoStore, replayDepth, RollbackController;
  var init_rollback = __esm({
    "node_modules/@colyseus/sdk/build/predict/rollback.mjs"() {
      init_drift();
      init_divergence();
      MemoStore = class {
        constructor() {
          /** seq → (key → memoized value). */
          __publicField(this, "byTick", /* @__PURE__ */ new Map());
          // Collision diagnostic (live path, diagnostics-gated): keys seen this tick.
          // Tracked separately from byTick — undefined computes are never stored there.
          __publicField(this, "diagTick", -1);
          __publicField(this, "diagKeys", /* @__PURE__ */ new Set());
          __publicField(this, "warnedKeys", /* @__PURE__ */ new Set());
        }
        /**
         * LIVE (`isReplay=false`): run `compute`, memoize a non-`undefined` result
         * under `(tick, key)`, return it. REPLAY (`isReplay=true`): return the memo
         * (or `undefined` if the live step memoized none) WITHOUT running `compute`.
         */
        run(tick, isReplay, key, compute) {
          if (isReplay)
            return this.byTick.get(tick)?.get(key);
          const v = compute();
          if (v !== void 0) {
            let m = this.byTick.get(tick);
            if (m === void 0) {
              m = /* @__PURE__ */ new Map();
              this.byTick.set(tick, m);
            }
            m.set(key, v);
          }
          return v;
        }
        /** Drop memos for seqs the server has acked (they'll never replay again). */
        prune(acked) {
          for (const tick of this.byTick.keys())
            if (tick <= acked)
              this.byTick.delete(tick);
        }
        clear() {
          this.byTick.clear();
          this.diagTick = -1;
          this.diagKeys.clear();
        }
      };
      replayDepth = 0;
      RollbackController = class {
        constructor(opts) {
          // --- Debug telemetry (no effect on prediction) ---------------------------
          /** Per-numeric-field correction injected by the most recent reconcile — the
           *  raw pop (rendered-before − corrected), nonzero even in snap mode. Reused
           *  object, overwritten each reconcile; read it right after, don't retain. */
          __publicField(this, "lastCorrection", {});
          /** Max |{@link lastCorrection}| across fields (world/pose units). ~0 ⇒ the
           *  prediction matched the server at the acked input. */
          __publicField(this, "lastCorrectionMag", 0);
          /** Increments once per reconcile — lets a consumer detect a fresh one
           *  (compare against a stored value) without a callback. */
          __publicField(this, "reconcileSeq", 0);
          /** Rolling reconcile drift (world/pose units). `ema` = persistent component
           *  (steady nonzero ⇒ divergence / rubber-banding); `peak` = recent decaying
           *  max (a spike over a low `ema` ⇒ network jitter, not divergence). Both ~0 ⇒
           *  the prediction matched the server. Updated once per reconcile. @see Drift */
          __publicField(this, "drift", newDrift());
          /** Per-field visual offset decaying toward 0 (numeric/pose fields only). */
          __publicField(this, "error", {});
          /** Previous step's SMOOTHED value (`current + error`) — render interpolates
           *  from this by {@link alpha} so motion is smooth above the step rate. */
          __publicField(this, "prev", {});
          /** Reused scratch for reconcile's pre-snap rendered values — no per-reconcile alloc. */
          __publicField(this, "renderedBefore", {});
          __publicField(this, "lastTick", -1);
          __publicField(this, "lastAcked", 0);
          /** Cached `input.epoch` — {@link tick} self-resets when the handle's epoch
           *  moves (reconnect / `input.reset()`), so the app never wires it manually. */
          __publicField(this, "lastEpoch");
          /** Seq floor for replay: inputs sent at/before this aren't replayed (they
           *  applied to a prior life — set to the sent count on {@link reset}). The
           *  unacked INPUTS themselves live on the input handle, not here. */
          __publicField(this, "replayFrom", 0);
          /** Highest input seq the LIVE prediction has stepped. Advanced by {@link catchUp}
           *  as the app sends (via the `onSend` hook); reconcile brings it back to
           *  `input.sentCount` after replay. */
          __publicField(this, "predictedSeq", 0);
          /** Re-entrancy guard: a user `step` that reads back a predicted value must not
           *  recurse into {@link catchUp}. */
          __publicField(this, "catching", false);
          /** Unsubscribe from the input handle's `onSend` (set in the constructor). */
          __publicField(this, "unsubscribeSend", () => {
          });
          /** Render interpolation accumulator: real time (ms) past the latest APPLIED
           *  step. `renderAlpha() = clamp(renderAcc / stepMs, 0, 1)`. Advanced by frame
           *  time in {@link tick}, consumed one `stepMs` per applied step in
           *  {@link catchUp}. While stepping keeps up it equals the exact fixed-timestep
           *  leftover (smooth) and stays in `[0, stepMs)`. The consume rule (see
           *  {@link catchUp}) is what makes it robust across all four render regimes —
           *  steady play, LOAD offset, PAUSE, and a tab-in HITCH — with no cap or special
           *  case: it grows freely (alpha just clamps at 1, so a pause HOLDS at the latest
           *  step), and every applied step snaps it back into `[0, stepMs)` so play,
           *  resume, and hitch all render smooth. */
          __publicField(this, "renderAcc", 0);
          /** Frame counter (one bump per {@link tick}) — pairs with
           *  {@link clampedReadTick} to catch render reads that precede the frame's
           *  sends (see {@link noteRenderRead}). */
          __publicField(this, "tickSeq", 0);
          /** `tickSeq` of the last render read taken while a full step was due but
           *  unapplied (alpha clamped at 1) — armed by {@link noteRenderRead},
           *  checked against the current frame by {@link catchUp}. */
          __publicField(this, "clampedReadTick", -1);
          /** One-shot: the read-before-pump warning already fired for this controller. */
          __publicField(this, "warnedStaleRead", false);
          __publicField(this, "stepCtx");
          /** Ack watermark handed to event sinks with each `ctx.predict` (one shared
           *  closure — no per-emit alloc). @see PredictSink._predictFromSim */
          __publicField(this, "ackWatermark", () => this.input_.lastProcessed);
          /** Per-seq memo backing `ctx.memo` — computed live, replayed verbatim, pruned on ack. */
          __publicField(this, "memos", new MemoStore());
          __publicField(this, "smoothMs");
          /** Teleport pop threshold — see {@link RollbackOptions.snap}. 0 = off. */
          __publicField(this, "snapThreshold");
          /** The fixed simulation step (ms) this controller predicts at — read by the
           *  owning `Predict` to pace `predict.tick(now)`. */
          __publicField(this, "stepMs");
          __publicField(this, "input_");
          __publicField(this, "onReconcile");
          /** Divergence-warning tolerance; `undefined` ⇒ off. @see warnOnDivergence */
          __publicField(this, "warnTolerance");
          /** Resolves ctx.reckonTime's unstamped fallback. @see RollbackOptions.clock */
          __publicField(this, "clock");
          /** Set when {@link dispose} is called — the owning Predict drops a `dead`
           *  child from its drive list on the next tick. */
          __publicField(this, "dead", false);
          /** Teardown hooks run synchronously by {@link dispose} (after `dead` is
           *  set) — the owning Predict restores its `value()` overlay here, so bound
           *  reads fall back the instant the controller dies, not a tick later. */
          __publicField(this, "disposedHooks", []);
          this.input_ = opts.input;
          this.clock = opts.clock;
          this.smoothMs = opts.smoothMs ?? (this.input_.patchRate ? this.input_.patchRate : 50);
          this.snapThreshold = opts.snap ?? 0;
          const stepMs = opts.stepMs ?? this.input_.stepMs ?? (opts.stepSeconds !== void 0 ? opts.stepSeconds * 1e3 : void 0);
          if (stepMs === void 0) {
            throw new Error("@colyseus/sdk reconciler: fixed simulation step is unknown. The server room must call setFixedTimestep() (or setTimestep()) so the input handle advertises a tick rate, or pass stepMs/stepSeconds explicitly \u2014 a wrong dt silently diverges rollback-replay.");
          }
          this.stepMs = stepMs;
          const dt = opts.stepSeconds ?? this.input_.stepSeconds ?? stepMs / 1e3;
          const subSteps = opts.subSteps ?? this.input_.subSteps ?? 1;
          this.stepCtx = {
            dt,
            dtMs: stepMs,
            tick: 0,
            isReplay: false,
            reckonTime: 0,
            lagCompActive: false,
            subSteps,
            subDt: dt / subSteps,
            subDtMs: stepMs / subSteps,
            // key-less form shares one slot per seq ("" — see StepContext.memo)
            memo: (keyOrCompute, compute) => typeof keyOrCompute === "string" ? this.memos.run(this.stepCtx.tick, this.stepCtx.isReplay, keyOrCompute, compute) : this.memos.run(this.stepCtx.tick, this.stepCtx.isReplay, "", keyOrCompute),
            // live-only by construction: replayed steps re-run the physics, never the event
            predict: (sink, payload) => {
              if (!this.stepCtx.isReplay)
                sink._predictFromSim(this.stepCtx.tick, payload, this.ackWatermark);
            }
          };
          this.onReconcile = opts.onReconcile;
          this.warnTolerance = opts.warnOnDivergence;
          this.lastAcked = this.input_.lastProcessed;
          this.lastEpoch = this.input_.epoch;
          this.predictedSeq = this.input_.sentCount;
          this.unsubscribeSend = this.input_.onSend(() => this.catchUp());
        }
        // --- Shared observe/reconcile loop -----------------------------------------
        /**
         * Advance one render frame (called by the owning `Predict.tick`): stamp the
         * render clock, reconcile if the server acked new input, then decay the
         * smooth-correction error. Live inputs are already stepped (eagerly, via the
         * `onSend` hook), so tick does NOT step them. The interpolation fraction is
         * derived from elapsed render time vs the fixed step (see {@link renderAlpha}),
         * so it holds steady at the latest step when stepping pauses.
         */
        tick(now2) {
          this.tickSeq++;
          const dt = this.lastTick < 0 ? 0 : now2 - this.lastTick;
          this.lastTick = now2;
          if (dt > 0 && this.stepMs > 0)
            this.renderAcc += dt;
          const epoch = this.input_.epoch;
          if (epoch !== this.lastEpoch) {
            this.lastEpoch = epoch;
            this.reset();
          }
          const acked = this.input_.lastProcessed;
          if (acked > this.lastAcked) {
            this.lastAcked = acked;
            this.reconcile(acked);
          }
          this.markDirty();
          if (dt <= 0)
            return;
          const k = this.smoothMs <= 0 ? 1 : 1 - Math.exp(-dt / this.smoothMs);
          for (const f of this.smoothedFields())
            this.error[f] -= this.error[f] * k;
        }
        /**
         * Render interpolation fraction ∈ [0, 1]: how far into the current step interval
         * we are — the {@link renderAcc} leftover over `stepMs`. Eases 0→1 across one
         * step, then CLAMPS at 1 — so when stepping pauses (input gated off on death, a
         * menu, a freeze) the render HOLDS at the latest step instead of sawtoothing
         * back to the previous one. Read by the subclasses' `value`/`pose`.
         */
        renderAlpha() {
          if (this.stepMs <= 0)
            return 1;
          const a = this.renderAcc / this.stepMs;
          return a < 0 ? 0 : a > 1 ? 1 : a;
        }
        /**
         * Record a render read (`value`/`pose` — the subclasses call this at the top
         * of theirs). A read taken while a full fixed step is DUE but not yet applied
         * (`renderAcc ≥ stepMs`, alpha clamped at 1) returns a one-step-stale pose; if
         * this frame's `input.send()` calls then arrive AFTER it, the app rendered
         * stale motion — the read-before-pump wiring bug ({@link catchUp} warns once).
         * The correct frame order is: `predict.tick(now)` → send the due inputs →
         * read `value()`/`pose()`. Raw `state`/`world` reads (game logic, hit-reg)
         * don't come through here and are order-independent. Reads made from inside
         * controller-driven user code (a `step` or effect during catch-up/replay) are
         * skipped — they aren't the app's render pass.
         */
        noteRenderRead() {
          if (this.catching || this.stepMs <= 0 || this.renderAcc < this.stepMs)
            return;
          this.clampedReadTick = this.tickSeq;
        }
        /**
         * Step every input sent since the last catch-up (predict each, zero-latency).
         * Driven by the input handle's `onSend` hook (subscribed in the constructor),
         * so it runs synchronously at the end of each `input.send()` — normally
         * stepping exactly the one just-sent input. The loop (rather than a single
         * step) makes it robust to a missed notification. Idempotent once caught up.
         */
        catchUp() {
          const sent = this.input_.sentCount;
          if (this.predictedSeq >= sent || this.catching)
            return;
          if (this.clampedReadTick === this.tickSeq && !this.warnedStaleRead) {
            this.warnedStaleRead = true;
            warnReadBeforePump();
          }
          this.catching = true;
          this.stepCtx.isReplay = false;
          for (let seq = this.predictedSeq + 1; seq <= sent; seq++) {
            const inp = this.input_.at(seq);
            if (inp !== void 0) {
              this.snapshotPrev();
              this.runStep(seq, inp);
              this.refreshRender();
              this.renderAcc -= this.stepMs;
              if (this.renderAcc < 0)
                this.renderAcc = 0;
              else if (this.renderAcc >= this.stepMs)
                this.renderAcc %= this.stepMs;
            }
            this.predictedSeq = seq;
          }
          this.catching = false;
        }
        /**
         * Set the shared step context for `seq` (tick + reckon instant), then let the
         * subclass run the user step. Used by both the live input path and the
         * reconcile replay loop, so the exact same step invocation drives forward and
         * rollback. `isReplay` is set by the caller before this.
         */
        runStep(seq, input) {
          this.stepCtx.tick = seq;
          const raw = this.input_.reckonTimeAt(seq);
          this.stepCtx.lagCompActive = raw > 0;
          this.stepCtx.reckonTime = raw > 0 ? raw : this.clock !== void 0 ? this.clock.serverNow() : 0;
          this.applyStep(input);
        }
        /**
         * Adopt the authoritative state and replay unacked inputs. Captures the
         * rendered pose first, adopts truth, replays the still-unacked inputs, then
         * re-bases the error so the rendered pose is UNCHANGED at this instant — the
         * correction then decays out via {@link tick}, hiding the pop.
         *
         * WIRE-PRECISION SHORT-CIRCUIT: when {@link truthMatchesAt} reports the
         * prediction at `acked` is wire-indistinguishable from the decoded truth,
         * adopt+replay are SKIPPED and the client keeps its own (full-precision)
         * state. This is what makes lossy wire types (float32 / auto `number`)
         * safe for reconciled fields: adopting a rounded truth over a correct
         * prediction injects rounding noise into the restore point, and at a
         * knife-edge sim branch (a grounded check, a step-up test) that epsilon
         * flips the branch — a real mispredict born from the wire, not the sim.
         * Skipping is also the fast path: a clean reconcile costs one per-field
         * compare instead of adopt + replay × pending. Ack bookkeeping still runs
         * (memo prune, `onReconcile`, zero-correction telemetry).
         */
        reconcile(acked) {
          const diag = this.warnTolerance !== void 0 || diagnosticsActive();
          if (this.truthMatchesAt(acked)) {
            if (diag) {
              for (const f of this.smoothedFields())
                this.lastCorrection[f] = 0;
              this.lastCorrectionMag = 0;
              updateDrift(this.drift, 0);
            }
            this.reconcileSeq++;
            this.memos.prune(acked);
            this.onReconcile?.(acked);
            return;
          }
          const renderedBefore = this.renderedBefore;
          for (const f of this.smoothedFields())
            renderedBefore[f] = this.readCurrent(f) + this.error[f];
          this.adoptTruth();
          const from = Math.max(acked, this.replayFrom);
          this.stepCtx.isReplay = true;
          this.catching = true;
          replayDepth++;
          try {
            for (let seq = from + 1; seq <= this.input_.sentCount; seq++) {
              const inp = this.input_.at(seq);
              if (inp !== void 0)
                this.runStep(seq, inp);
            }
          } finally {
            replayDepth--;
          }
          this.catching = false;
          this.refreshRender();
          this.predictedSeq = this.input_.sentCount;
          const hard = this.smoothMs <= 0;
          const wantMag = diag || this.snapThreshold > 0;
          let mag = 0;
          for (const f of this.smoothedFields()) {
            const correction = renderedBefore[f] - this.readCurrent(f);
            this.error[f] = hard ? 0 : correction;
            if (wantMag) {
              const a = correction < 0 ? -correction : correction;
              if (a > mag)
                mag = a;
            }
            if (diag)
              this.lastCorrection[f] = correction;
          }
          const popped = this.snapThreshold > 0 && mag > this.snapThreshold;
          if (popped) {
            for (const f of this.smoothedFields()) {
              this.error[f] = 0;
              this.prev[f] = this.readCurrent(f);
            }
          }
          this.reconcileSeq++;
          if (diag) {
            this.lastCorrectionMag = mag;
            if (!popped) {
              updateDrift(this.drift, mag);
              if (this.warnTolerance !== void 0 && classifyDrift(this.drift, this.warnTolerance) === "diverging") {
                warnDivergence(acked, this.lastCorrection, this.drift.ema, this.warnTolerance);
              }
            }
          }
          this.memos.prune(acked);
          this.onReconcile?.(acked);
        }
        /** Number of unacknowledged inputs currently buffered. */
        get pendingCount() {
          return this.input_.pendingCount;
        }
        /**
         * Re-seed local state from the authoritative instance(s): clears the error
         * offsets, memos, and the in-flight window (prior-life sends won't replay).
         *
         * Mostly the library's job: the controller self-resets when the input handle
         * resets (reconnect / `input.reset()` — it polls `input.epoch`), and a
         * {@link RollbackOptions.snap} threshold pops big positional jumps
         * (teleport / respawn) with no reset at all. Call this yourself only for
         * discontinuities the library can't see: a schema field changed meaning with
         * no positional jump and no input flow (a round flip in a backgrounded tab),
         * app-side context went stale (a map swap), or in-flight inputs the app
         * knows are void (death).
         */
        reset() {
          this.reseedState();
          resetDrift(this.drift);
          this.replayFrom = this.input_.sentCount;
          this.predictedSeq = this.input_.sentCount;
          this.lastAcked = this.input_.lastProcessed;
          this.renderAcc = 0;
          this.memos.clear();
          this.markDirty();
        }
        /** Register a teardown hook for {@link dispose}. Idempotent-safe: hooks run
         *  once (the list is drained). */
        onDisposed(hook) {
          this.disposedHooks.push(hook);
        }
        /** Stop being driven by the owning Predict and unsubscribe from the input
         *  handle's sends. Runs {@link onDisposed} hooks synchronously. */
        dispose() {
          this.dead = true;
          this.unsubscribeSend();
          for (const hook of this.disposedHooks.splice(0))
            hook();
        }
        /**
         * Is the prediction AT the acked seq wire-indistinguishable from the decoded
         * authoritative truth? `true` short-circuits {@link reconcile} (no adopt, no
         * replay — the client's own full-precision state stands). Requires per-seq
         * predicted-state history plus knowledge of each field's wire precision, so
         * only the flat `Reconciler` implements it (its truth is a declared `fields`
         * list on one schema instance); `SimReconciler` can't see through its
         * `adopt`/`pose` closures and inherits this default.
         */
        truthMatchesAt(_acked) {
          return false;
        }
        /** Refresh any derived render state after a step (SimReconciler re-samples its
         *  pose). Called after each live catch-up step and once after reconcile replay.
         *  Default no-op (the flat Reconciler mutates its state in place). */
        refreshRender() {
        }
        /** Invalidate any cached render pose after state/alpha changes. Default no-op
         *  (the flat Reconciler recomputes `value()` on read). */
        markDirty() {
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/predict/predictedEventChannel.mjs
  var SINGLETON_KEY, DEFAULT_GRACE_TICKS, PredictedEventChannel;
  var init_predictedEventChannel = __esm({
    "node_modules/@colyseus/sdk/build/predict/predictedEventChannel.mjs"() {
      init_predictedEvents();
      init_rollback();
      SINGLETON_KEY = 0;
      DEFAULT_GRACE_TICKS = 10;
      PredictedEventChannel = class {
        constructor(opts, clock) {
          __publicField(this, "opts");
          /** Settlement engine: TTL clock + accepted-exemption live here. */
          __publicField(this, "store");
          /** Pending payloads by entry key (payload echoed to the settle callbacks).
           *  `acked` is the emitting controller's watermark (sim-born entries only). */
          __publicField(this, "entries", /* @__PURE__ */ new Map());
          __publicField(this, "now");
          __publicField(this, "cooldownUntil", -Infinity);
          __publicField(this, "warnedReplayPredict", false);
          /** Set by {@link dispose} — the owning Predict drops a dead channel from
           *  its drive list on the next tick. */
          __publicField(this, "dead", false);
          /** Teardowns drained by {@link dispose} — populated by the owning
           *  Predict's `defineEvent` (`confirmOn` bindings). @internal */
          __publicField(this, "teardowns", []);
          this.opts = opts;
          this.now = () => clock?.serverNow() ?? performance.now();
          this.store = PredictedEvents.get({ clock }, {
            ttlMs: opts.ttlMs ?? DEFAULT_TTL_POLICY,
            // one internal rejection path — TTL prune and explicit reject() both land here
            onReject: (key) => {
              const e = this.entries.get(key);
              this.entries.delete(key);
              if (e)
                this.opts.onReject?.(e.payload);
            }
          });
        }
        /** Sim-born prediction — reached via `ctx.predict(channel, payload)`, which
         *  only forwards LIVE steps (replays are filtered before this is called). */
        _predictFromSim(seq, payload, acked) {
          this.add(seq, payload, acked);
        }
        /**
         * Predict from OUTSIDE the sim (a UI-optimistic action with no rollback
         * timeline). Inside a reconciler `step`, use `ctx.predict(channel, payload)`
         * instead — this form is backstopped (a call that lands inside a rollback
         * replay no-ops and warns once) but the ctx form is live-only by
         * construction.
         */
        predict(payload) {
          if (isReplaying()) {
            if (!this.warnedReplayPredict) {
              this.warnedReplayPredict = true;
              console.warn(`@colyseus/sdk: PredictedEventChannel${this.opts.label ? ` "${this.opts.label}"` : ""}.predict() was called during a rollback replay and ignored. Inside a reconciler step, use ctx.predict(channel, payload).`);
            }
            return;
          }
          this.add(-1, payload);
        }
        add(seq, payload, acked) {
          const key = this.opts.uniqueBy !== void 0 ? this.opts.uniqueBy(payload) : typeof payload === "string" || typeof payload === "number" ? payload : SINGLETON_KEY;
          if (this.entries.has(key))
            return;
          const t2 = this.now();
          if (this.opts.cooldownMs !== void 0) {
            if (t2 < this.cooldownUntil)
              return;
            this.cooldownUntil = t2 + this.opts.cooldownMs;
          }
          const handle = this.store.predict(key, t2);
          if (acked !== void 0)
            handle.accept();
          this.entries.set(key, { payload, seq, acked });
          this.opts.onPredict?.(payload);
        }
        /** Is a prediction pending? With `key`, that entry; without, any. */
        has(key) {
          return key === void 0 ? this.entries.size > 0 : this.entries.has(key);
        }
        /** Number of pending (unsettled) predictions. */
        get pendingCount() {
          return this.entries.size;
        }
        /**
         * The server agreed: settle the entry for `key` — or EVERY pending entry
         * when omitted (the single-pending shape). Fires `onConfirm` per settled
         * entry; never `onReject`. Returns how many entries were settled — `0`
         * means the event arrived unpredicted (the caller usually plays the
         * feedback it skipped optimistically); {@link
         * PredictedEventChannelOptions.onUnpredicted} is the push form of that.
         *
         * ORDERING GUARANTEES:
         *   - the entry is removed BEFORE its `onConfirm` fires — `has(key)`
         *     inside `onConfirm` is already `false`. Branch on the callbacks
         *     (`onConfirm` = we predicted it, `onUnpredicted` = we didn't), never
         *     on a `has()` pre-read racing the confirm.
         *   - when nothing settles, `onUnpredicted` fires with the key.
         */
        confirm(key) {
          let n = 0;
          for (const k of this.settleKeys(key)) {
            const e = this.entries.get(k);
            if (e === void 0)
              continue;
            this.entries.delete(k);
            this.store.confirm(k);
            this.opts.onConfirm?.(e.payload);
            n++;
          }
          if (n === 0)
            this.opts.onUnpredicted?.(key);
          return n;
        }
        /** The server overruled: reject the entry for `key` — or every pending
         *  entry when omitted. Fires `onReject` per entry. Returns the count. */
        reject(key) {
          let n = 0;
          for (const k of this.settleKeys(key)) {
            if (!this.entries.has(k))
              continue;
            this.store.reject(k);
            n++;
          }
          return n;
        }
        settleKeys(key) {
          return key !== void 0 ? [key] : [...this.entries.keys()];
        }
        /** Drop every pending entry SILENTLY (no callbacks) — respawns, scene
         *  teardown, "this life's predictions no longer apply". */
        clear() {
          this.entries.clear();
          this.store.clear();
        }
        /** Per-frame drive (the owning Predict calls this from `tick()`):
         *  sim-born grace-tick auto-rejects first, then wall-clock TTL eviction. */
        prune() {
          if (this.entries.size > 0) {
            const grace = this.opts.graceTicks ?? DEFAULT_GRACE_TICKS;
            for (const [key, e] of [...this.entries]) {
              if (e.acked !== void 0 && e.acked() >= e.seq + grace)
                this.store.reject(key);
            }
          }
          this.store.prune();
        }
        /** @internal */
        _addTeardown(fn) {
          this.teardowns.push(fn);
        }
        /** Stop being driven and drop all entries (silently). */
        dispose() {
          for (const fn of this.teardowns.splice(0))
            fn();
          this.dead = true;
          this.clear();
          this.store.dispose();
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/predict/predictedSpawns.mjs
  var PredictedSpawns;
  var init_predictedSpawns = __esm({
    "node_modules/@colyseus/sdk/build/predict/predictedSpawns.mjs"() {
      init_predictedEvents();
      PredictedSpawns = class {
        constructor(opts = {}, clock = null) {
          __publicField(this, "opts");
          __publicField(this, "clock");
          __publicField(this, "correlate");
          __publicField(this, "ttl");
          /** Master index: every live entry (pending + confirmed + foreign), in
           *  insertion order — FIFO correlation walks this picking the oldest
           *  still-`pending` entry. */
          __publicField(this, "byId", /* @__PURE__ */ new Map());
          /** Secondary index: authoritative instance → entry, for `onRemove`. */
          __publicField(this, "byServer", /* @__PURE__ */ new Map());
          __publicField(this, "nextId", 1);
          __publicField(this, "lastTickAt");
          __publicField(this, "detach");
          /** Set by {@link dispose}; the owning Predict drops a `dead` child on its
           *  next tick. */
          __publicField(this, "dead", false);
          __publicField(this, "handleAdd", (server, _key) => {
            if (this.byServer.has(server)) {
              return;
            }
            const matched = this.isOwned(server) ? this.takeMatch(server) : void 0;
            if (matched) {
              this.confirmEntry(matched, server);
            } else {
              const entry = { id: this.nextId++, server, local: void 0, state: "confirmed", at: void 0, leadMs: 0, accepted: false, data: this.makeData() };
              this.byId.set(entry.id, entry);
              this.byServer.set(server, entry);
            }
          });
          __publicField(this, "handleRemove", (server, _key) => {
            const entry = this.byServer.get(server);
            if (entry) {
              this.byServer.delete(server);
              this.byId.delete(entry.id);
            }
          });
          __publicField(this, "readServer", (server, field) => server[field]);
          this.opts = opts;
          this.clock = clock;
          this.correlate = opts.correlate ?? "fifo";
          this.ttl = opts.ttl ?? DEFAULT_TTL_POLICY;
        }
        /**
         * Wire the store to a collection's add/remove stream. `subscribe` receives
         * the store's handlers and returns a detacher. Called once by
         * `predict.spawns(...)`; call it yourself for standalone use, e.g.
         *
         * ```ts
         * const cb = Callbacks.get(room);
         * spawns.attach((onAdd, onRemove) => {
         *   const a = cb.onAdd("bullets", onAdd);
         *   const r = cb.onRemove("bullets", onRemove);
         *   return () => { a?.(); r?.(); };
         * });
         * ```
         */
        attach(subscribe) {
          this.detach?.();
          this.detach = subscribe(this.handleAdd, this.handleRemove);
        }
        /** Record an optimistic local spawn. Returns a handle for cancellation. */
        spawn(local) {
          const id = this.nextId++;
          const data = this.makeData();
          const entry = { id, server: void 0, local, state: "pending", at: this.now(), leadMs: 0, accepted: false, data };
          this.byId.set(id, entry);
          return {
            id,
            local,
            data,
            // Pending-safe: a confirmed entry is owned by the authoritative entity,
            // so a late rollback must not delete it.
            cancel: () => {
              const e = this.byId.get(id);
              if (e && e.state === "pending") {
                this.byId.delete(id);
              }
            },
            accept: () => {
              const e = this.byId.get(id);
              if (e) {
                e.accepted = true;
              }
            }
          };
        }
        /** Transition a matched pending entry to confirmed in place (the live object
         *  is reused across handoff — same `id`). */
        confirmEntry(entry, server) {
          entry.server = server;
          entry.state = "confirmed";
          const spawnTime = this.opts.spawnTime;
          if (spawnTime !== void 0 && entry.at !== void 0) {
            entry.leadMs = spawnTime(server) - entry.at;
          }
          this.byServer.set(server, entry);
        }
        /** Find a pending local to pair with `server`, per the correlation
         *  strategy. The matched entry transitions in place (not removed). */
        takeMatch(server) {
          const corr = this.correlate;
          if (typeof corr !== "function") {
            for (const entry of this.byId.values()) {
              if (entry.state === "pending") {
                return entry;
              }
            }
            return void 0;
          }
          for (const entry of this.byId.values()) {
            if (entry.state === "pending" && corr(entry.local, server)) {
              return entry;
            }
          }
          return void 0;
        }
        isOwned(server) {
          return this.opts.owned ? this.opts.owned(server) : true;
        }
        makeData() {
          return this.opts.data ? this.opts.data() : void 0;
        }
        /**
         * Advance pending locals via {@link PredictedSpawnsOptions.step}.
         * Confirmed/foreign entries are left to the authoritative state.
         *
         * With a clock, `dt` is derived on the clock's `serverNow()` axis — the
         * SAME axis `at` (and thus the measured input lead) live on — so a pending
         * local's flight and the confirmed entity's lead-reckon are the same
         * expression by construction: the handoff cannot jump, no matter how
         * biased or drifty the client's server-clock estimate is. Without a
         * clock, `now` (typically `performance.now()`) paces the step.
         */
        tick(now2 = performance.now()) {
          const step = this.opts.step;
          const t2 = this.clock !== null ? this.clock.serverNow() : now2;
          if (step !== void 0 && this.lastTickAt !== void 0) {
            const dt = Math.max(0, (t2 - this.lastTickAt) / 1e3);
            if (dt > 0) {
              for (const entry of this.byId.values()) {
                if (entry.state === "pending") {
                  step(entry.local, dt);
                }
              }
            }
          }
          this.lastTickAt = t2;
        }
        /** Drop pending locals older than the TTL policy — mispredicts the server
         *  never confirmed. Uses `serverNow()` and the RTT-aware TTL. */
        prune() {
          if (this.byId.size === 0) {
            return;
          }
          const now2 = this.now();
          const ttl = this.ttl(this.clock?.smoothedRtt() ?? 0);
          for (const entry of this.byId.values()) {
            if (entry.state === "pending" && !entry.accepted && entry.at !== void 0 && now2 - entry.at > ttl) {
              this.byId.delete(entry.id);
              this.opts.onReject?.(entry.local, entry.id);
            }
          }
        }
        /** Iterate the merged view — exactly one entry per logical entity. */
        entries() {
          return this.byId.values();
        }
        /** The entry an authoritative instance collapsed onto (or was surfaced as,
         *  for foreign entities) — e.g. to reach `leadMs`/`data` from a collection
         *  callback that only has the server instance. */
        entryFor(server) {
          return this.byServer.get(server);
        }
        /**
         * Unified field read across the predicted → authoritative handoff:
         * pending entries read the stepped local; confirmed entries read the
         * authoritative instance through the bound reader — `predict.value()`
         * (reckoned, lead-aware) when created via `predict.spawns(...)` with
         * `fields`, a raw field read otherwise. Render from this and the handoff
         * is invisible: same `id`, same timeline, one code path.
         */
        value(entry, field) {
          if (entry.server !== void 0) {
            return this.readServer(entry.server, field);
          }
          return entry.local[field];
        }
        /** Route confirmed-entry `value()` reads (wired by `predict.spawns` to its
         *  reckon slots; standalone stores keep the raw default). */
        bindReader(read2) {
          this.readServer = read2;
        }
        /** Is `id` still live this frame? Useful for despawning stale sprites. */
        alive(id) {
          return this.byId.has(id);
        }
        /** Total live entries (pending + confirmed + foreign). */
        get size() {
          return this.byId.size;
        }
        /** Drop all predictions and tracked entries (keeps the subscription). */
        clear() {
          this.byId.clear();
          this.byServer.clear();
        }
        /** Detach from the collection, drop everything, and mark dead so the owning
         *  Predict stops driving it. */
        dispose() {
          this.dead = true;
          this.detach?.();
          this.detach = void 0;
          this.clear();
        }
        now() {
          return this.clock?.serverNow() ?? performance.now();
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/predict/reconciler.mjs
  var asScalar, Reconciler;
  var init_reconciler = __esm({
    "node_modules/@colyseus/sdk/build/predict/reconciler.mjs"() {
      init_rollback();
      init_schema_reflect();
      init_divergence();
      asScalar = (v) => typeof v === "number" ? v : typeof v === "boolean" ? v ? 1 : 0 : NaN;
      Reconciler = class extends RollbackController {
        constructor(instance, opts) {
          super(opts);
          /** The current predicted step state (the "true" state, advanced one fixed
           *  step per input). Read raw for logic; rendered via interpolation. */
          __publicField(this, "local", {});
          __publicField(this, "fields");
          __publicField(this, "numericFields", []);
          __publicField(this, "step");
          __publicField(this, "instance");
          // --- Wire-precision-aware reconcile (see RollbackController.truthMatchesAt) --
          /** Per-field wire quantizer, parallel to `fields`: maps a predicted float64
           *  to the exact value the wire would deliver (fround for `float32`, the
           *  codec's dynamic rule for auto `number`, identity for exact types). */
          __publicField(this, "wireRound", []);
          /** Per-seq predicted-state ring (values via {@link asScalar}): slot
           *  `seq % size` holds the post-step field values for that seq; `historySeq`
           *  validates the slot (-1 = empty). Written on every applied step — live AND
           *  replay, so after a rollback the ring tracks the post-rollback trajectory.
           *  Sized to the input handle's replay ring: same seq window, ages out together. */
          __publicField(this, "history");
          __publicField(this, "historySeq");
          __publicField(this, "historySize");
          /** False when a declared field isn't a number/boolean at construction (the
           *  ring can't represent it) — the short-circuit is then disabled and every
           *  reconcile adopts, exactly the pre-history behavior. */
          __publicField(this, "historyOn");
          /** Schema scalars absent from an EXPLICIT `fields` list — the dev
           *  diagnostic's watch set. null ⇒ diagnostic off (derived list, complete
           *  list, or no metadata): applyStep's check is then one null compare. */
          __publicField(this, "undeclared", null);
          /** Cached dev proxy over `local` handed to `step` while the debug overlay
           *  is active (see {@link stepView}). */
          __publicField(this, "devView", null);
          this.instance = instance;
          const explicit = opts.fields;
          const fields = explicit ?? scalarFieldsOf(instance).fields;
          if (explicit === void 0 && fields.length === 0) {
            throw new Error("predict.reconciler(): no `fields` given and none derivable \u2014 the instance has no schema metadata (a plain object, or a schema with no scalar fields). Pass the decoded instance from room.state, or list `fields` explicitly.");
          }
          this.fields = fields;
          this.step = opts.step;
          let scalarOnly = this.fields.length > 0;
          for (const f of this.fields) {
            const v = instance[f];
            this.local[f] = v;
            if (typeof v === "number") {
              this.numericFields.push(f);
              this.prev[f] = v;
              this.error[f] = 0;
            } else if (typeof v !== "boolean")
              scalarOnly = false;
            this.wireRound.push(wireQuantizerOf(instance, f));
          }
          this.historyOn = scalarOnly;
          this.historySize = this.input_.replayBufferSize ?? 64;
          this.history = new Float64Array(this.historyOn ? this.historySize * this.fields.length : 0);
          this.historySeq = new Float64Array(this.historyOn ? this.historySize : 0).fill(-1);
          if (explicit !== void 0) {
            const declared = new Set(this.fields);
            const rest = scalarFieldsOf(instance).fields.filter((f) => !declared.has(f));
            if (rest.length > 0)
              this.undeclared = new Set(rest);
          }
        }
        /**
         * The TRUE predicted state — read it for game logic, and mutate it directly
         * to apply a per-step side-effect (e.g. a collision bounce). It carries no
         * interpolation / smooth-correction offset (that's what {@link value} adds
         * for rendering). To survive a reconcile, a mutation must be reproducible by
         * `step` during replay — record it per-seq and re-apply it inside `step`.
         *
         * Always current — inputs are stepped eagerly as you `send()` them (the
         * reconciler observes the handle). Plain object access — no string-keyed
         * get/set, no mutator closure. The reconciler tracks ONE entity, so its state
         * is naturally a single struct; this ports to `state.vy = …` in C# / Lua and
         * `state->vy = …` in C.
         */
        get state() {
          return this.local;
        }
        /** @internal Bound registrations for the owning Predict's `value()` overlay:
         *  this reconciler's numeric fields on its one instance, pose key = field
         *  name ({@link value} already reads by field). Empty source refId (plain
         *  test fixtures) is skipped by the overlay installer. */
        get boundRegistrations() {
          return [{ source: this.instance, fields: this.numericFields, poseKeys: this.numericFields }];
        }
        /**
         * Rendered value: the predicted state interpolated between the previous and
         * current fixed step by {@link renderAlpha}, plus the decaying correction
         * offset. Smooth above the step rate (at ~one step of render latency). Numeric
         * fields only; non-numeric fields return the current value verbatim.
         */
        value(field) {
          this.noteRenderRead();
          const c = this.local[field];
          if (typeof c !== "number")
            return c;
          const smoothed = c + (this.error[field] ?? 0);
          const p = this.prev[field] ?? smoothed;
          return p + (smoothed - p) * this.renderAlpha();
        }
        // --- RollbackController hooks ----------------------------------------------
        smoothedFields() {
          return this.numericFields;
        }
        readCurrent(field) {
          return this.local[field];
        }
        applyStep(input) {
          const state = this.undeclared !== null && diagnosticsActive() ? this.stepView() : this.local;
          this.step(this.stepCtx, state, input);
          if (this.historyOn) {
            const seq = this.stepCtx.tick;
            const slot = seq % this.historySize;
            const base = slot * this.fields.length;
            for (let i = 0; i < this.fields.length; i++) {
              this.history[base + i] = asScalar(this.local[this.fields[i]]);
            }
            this.historySeq[slot] = seq;
          }
        }
        /** Dev-only view of `local` for `step`: warns ONCE per schema scalar missing
         *  from the explicit `fields` list on first read/write — the "step touched a
         *  field the reconciler doesn't mirror" hazard (prediction integrates on a
         *  stale value; rubber-bands only under latency). String keys only: symbols
         *  (runtime probes) and non-schema scratch keys forward untouched. Built
         *  lazily on the first overlay-active step, then cached — identity is stable
         *  across live and replay steps. Non-semantic by construction (forwards
         *  everything unchanged) — ports substitute a native check or skip it, see
         *  PORTING.md. */
        stepView() {
          if (this.devView !== null)
            return this.devView;
          const undeclared = this.undeclared;
          const warned = /* @__PURE__ */ new Set();
          const check = (verb, prop) => {
            if (typeof prop !== "string" || !undeclared.has(prop) || warned.has(prop))
              return;
            warned.add(prop);
            console.warn(`@colyseus/sdk predict: step ${verb} "${prop}" \u2014 a schema field NOT in this reconciler's \`fields\` list, so it is never mirrored or replayed: prediction integrates on top of a stale value and rubber-bands under latency. Add "${prop}" to \`fields\`, or omit \`fields\` to mirror every scalar field. Read adopt-only fields off the raw instance instead of the predicted state.`);
          };
          this.devView = new Proxy(this.local, {
            get(t2, prop, recv) {
              check("read", prop);
              return Reflect.get(t2, prop, recv);
            },
            set(t2, prop, v, recv) {
              check("wrote", prop);
              return Reflect.set(t2, prop, v, recv);
            }
          });
          return this.devView;
        }
        /**
         * Wire-precision compare: the prediction at `acked` (from the history ring)
         * against the decoded truth on the instance, each predicted value passed
         * through its field's wire quantizer. All fields indistinguishable ⇒ the
         * wire could not have told the server anything different ⇒ skip adopt+replay
         * (see {@link RollbackController.reconcile}). Any miss — ring slot aged out
         * or pre-reset, NaN, a genuine mismatch — falls back to a full adopt.
         */
        truthMatchesAt(acked) {
          if (!this.historyOn)
            return false;
          const slot = acked % this.historySize;
          if (this.historySeq[slot] !== acked)
            return false;
          const base = slot * this.fields.length;
          const inst = this.instance;
          for (let i = 0; i < this.fields.length; i++) {
            if (this.wireRound[i](this.history[base + i]) !== asScalar(inst[this.fields[i]]))
              return false;
          }
          return true;
        }
        snapshotPrev() {
          for (const f of this.numericFields)
            this.prev[f] = this.local[f] + this.error[f];
        }
        adoptTruth() {
          const inst = this.instance;
          for (const f of this.fields)
            this.local[f] = inst[f];
        }
        reseedState() {
          const inst = this.instance;
          for (const f of this.fields)
            this.local[f] = inst[f];
          for (const f of this.numericFields) {
            this.prev[f] = this.local[f];
            this.error[f] = 0;
          }
          this.historySeq.fill(-1);
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/predict/simReconciler.mjs
  var SimReconciler;
  var init_simReconciler = __esm({
    "node_modules/@colyseus/sdk/build/predict/simReconciler.mjs"() {
      init_rollback();
      init_schema_reflect();
      SimReconciler = class extends RollbackController {
        constructor(opts) {
          super(opts);
          /** Your world handle — set once at construction (bound entries already
           *  materialized into mirrors), passed to every callback, never swapped. */
          __publicField(this, "worldHandle");
          /** Auto-bound entries (decoded schema instances found in `world`),
           *  resolved once at construction. Empty for fully-opaque worlds. */
          __publicField(this, "bindings", []);
          /** Current step's RAW pose, refreshed after every step: bound
           *  `"<part>.<field>"` fields read off the mirrors + the custom `pose`
           *  callback's fields (written after — custom wins on key collision). */
          __publicField(this, "curPose", {});
          /** Pose field names (bound keys ∪ custom keys), captured on the first
           *  {@link refreshPose}. */
          __publicField(this, "poseFields", []);
          /** The custom `pose` callback's own field names (first-call snapshot). */
          __publicField(this, "customFields", []);
          __publicField(this, "fieldsReady", false);
          /** Reused scratch for {@link pose}: smoothed prev/cur endpoints + memo. */
          __publicField(this, "poseA", {});
          __publicField(this, "poseB", {});
          __publicField(this, "renderPose", {});
          /** Set whenever the pose endpoints/alpha change; {@link pose} recomputes once. */
          __publicField(this, "poseDirty", true);
          __publicField(this, "step");
          __publicField(this, "adopt");
          /** The `pose` option callback, stored under a distinct name so it doesn't
           *  shadow the public {@link pose} method. */
          __publicField(this, "readPose");
          __publicField(this, "interpolate");
          const world = opts.world;
          for (const part of Object.keys(world)) {
            const src2 = world[part];
            if (src2 === null || typeof src2 !== "object")
              continue;
            if (refIdOf(src2) === void 0) {
              if (metadataOf(src2) !== void 0) {
                throw new Error(`predict.sim(): world.${part} is a schema instance that hasn't been decoded (no refId). Pass the decoded instance from room.state (e.g. inside onAdd), or a plain object for opaque scratch.`);
              }
              continue;
            }
            const { fields, numeric } = scalarFieldsOf(src2);
            if (fields.length === 0) {
              throw new Error(`predict.sim(): world.${part} is a decoded ref with no scalar fields to bind. Binding a whole COLLECTION isn't supported (yet) \u2014 spread its children into world parts (one entry per entity, fixed at construction). Nest a scalar-less instance below a plain wrapper if you meant it as an opaque handle.`);
            }
            const mirror = {};
            for (const f of fields)
              mirror[f] = src2[f];
            world[part] = mirror;
            const poseKeys = numeric.map((f) => `${part}.${f}`);
            this.bindings.push({ source: src2, mirror, fields, numeric, poseKeys });
          }
          if (this.bindings.length === 0 && opts.adopt === void 0) {
            throw new Error("predict.sim(): no restore point \u2014 world has no schema-bound entries and no adopt() was provided. Put decoded schema instances in world (auto-bound), or provide adopt().");
          }
          this.worldHandle = opts.world;
          this.step = opts.step;
          this.adopt = opts.adopt;
          this.readPose = opts.pose;
          this.interpolate = opts.interpolate;
          this.refreshPose();
          for (const f of this.poseFields) {
            this.prev[f] = this.curPose[f];
            this.error[f] = 0;
          }
        }
        /** Read the world pose into {@link curPose}: bound fields off the mirrors,
         *  then the custom `pose` callback's fields (custom wins on collision).
         *  Captures the pose field set once, on the first call. */
        refreshPose() {
          const cur = this.curPose;
          for (const b of this.bindings) {
            const { mirror, numeric, poseKeys } = b;
            for (let i = 0; i < numeric.length; i++)
              cur[poseKeys[i]] = mirror[numeric[i]];
          }
          if (this.readPose !== void 0) {
            const pose = this.readPose(this.worldHandle);
            if (!this.fieldsReady)
              this.customFields = Object.keys(pose);
            for (const f of this.customFields)
              cur[f] = pose[f];
          }
          if (!this.fieldsReady) {
            const keys = [];
            for (const b of this.bindings)
              for (const k of b.poseKeys)
                keys.push(k);
            for (const f of this.customFields)
              if (!keys.includes(f))
                keys.push(f);
            this.poseFields = keys;
            this.fieldsReady = true;
          }
          this.poseDirty = true;
        }
        /** Your world handle (passed to every callback). Bound entries read as their
         *  plain mirrors — capture parts from HERE (post-construction), not from the
         *  literal you passed in. Always current — inputs are stepped eagerly as you
         *  `send()` them (the reconciler observes the handle). */
        get world() {
          return this.worldHandle;
        }
        /** @internal Bound (instance, numeric field, pose key) registrations for the
         *  owning Predict's `value()` overlay — one entry per bound world part. */
        get boundRegistrations() {
          return this.bindings.map((b) => ({ source: b.source, fields: b.numeric, poseKeys: b.poseKeys }));
        }
        /**
         * Rendered value for one pose field — bound fields by their dotted key
         * (`"paddle.x"`), custom pose fields by their own name: the predicted pose
         * interpolated between the previous and current fixed step by
         * {@link renderAlpha}, plus the decaying correction offset. When a custom
         * {@link SimReconcilerOptions.interpolate} is set, reads it off the
         * interpolated {@link pose}. For bound entities prefer the room-wide idiom
         * `predict.value(instance, field)` — same value, no handle threading.
         */
        value(field) {
          this.noteRenderRead();
          if (this.interpolate)
            return this.pose()[field];
          const c = this.curPose[field] + (this.error[field] ?? 0);
          const p = this.prev[field] ?? c;
          return p + (c - p) * this.renderAlpha();
        }
        /**
         * The full interpolated + smooth-corrected render pose (bound `"part.field"`
         * keys included). Use this (not repeated {@link value} calls) when a custom
         * `interpolate` is set — it's computed once per frame and memoized. The
         * returned record is REUSED — read it synchronously.
         */
        pose() {
          this.noteRenderRead();
          if (!this.poseDirty)
            return this.renderPose;
          const t2 = this.renderAlpha();
          const a = this.poseA, b = this.poseB;
          for (const f of this.poseFields) {
            a[f] = this.prev[f] ?? this.curPose[f];
            b[f] = this.curPose[f] + (this.error[f] ?? 0);
          }
          if (this.interpolate) {
            const out = this.interpolate(a, b, t2);
            for (const f of this.poseFields)
              this.renderPose[f] = out[f];
          } else {
            for (const f of this.poseFields)
              this.renderPose[f] = a[f] + (b[f] - a[f]) * t2;
          }
          this.poseDirty = false;
          return this.renderPose;
        }
        // --- RollbackController hooks ----------------------------------------------
        smoothedFields() {
          return this.poseFields;
        }
        readCurrent(field) {
          return this.curPose[field];
        }
        applyStep(input) {
          this.step(this.stepCtx, this.worldHandle, input);
        }
        /** Bound triples pull first — every bound field, unconditionally (replay has
         *  mutated the mirrors since the last adopt, so even a server-unchanged field
         *  must be re-seeded or the next replay double-applies inputs on top of a
         *  stale predicted value). The user `adopt` then covers the opaque rest. */
        adoptTruth() {
          for (const b of this.bindings) {
            const { source, mirror, fields } = b;
            for (let i = 0; i < fields.length; i++)
              mirror[fields[i]] = source[fields[i]];
          }
          this.adopt?.(this.worldHandle);
        }
        refreshRender() {
          this.refreshPose();
        }
        markDirty() {
          this.poseDirty = true;
        }
        snapshotPrev() {
          for (const f of this.poseFields)
            this.prev[f] = this.curPose[f] + this.error[f];
        }
        reseedState() {
          this.adoptTruth();
          this.refreshPose();
          for (const f of this.poseFields) {
            this.prev[f] = this.curPose[f];
            this.error[f] = 0;
          }
        }
      };
    }
  });

  // node_modules/@colyseus/sdk/build/predict/confirmOn.mjs
  function wireConfirmOn(callbacks, channel, on, sessionId) {
    const offs = [];
    if (on.field !== void 0) {
      const listeners = /* @__PURE__ */ new Map();
      offs.push(callbacks.onAdd(on.collection, (child, key) => {
        if (listeners.has(child))
          return;
        listeners.set(child, callbacks.listen(
          child,
          on.field,
          (v) => {
            if (v === on.equals)
              channel.confirm(key);
          },
          // no immediate fire: a child already flipped at bind time is
          // history, not a settle signal (would fire onUnpredicted)
          false
        ));
      }));
      offs.push(callbacks.onRemove(on.collection, (child) => {
        listeners.get(child)?.();
        listeners.delete(child);
      }));
      offs.push(() => {
        for (const off of listeners.values())
          off();
        listeners.clear();
      });
    } else if (on.event === "remove") {
      offs.push(callbacks.onRemove(on.collection, (_child, key) => {
        channel.confirm(key);
      }));
    } else {
      offs.push(callbacks.onAdd(on.collection, (child) => {
        if (on.mine !== void 0 && child[on.mine] !== sessionId?.())
          return;
        channel.confirm();
      }, false));
    }
    return () => {
      for (const off of offs.splice(0))
        off?.();
    };
  }
  var init_confirmOn = __esm({
    "node_modules/@colyseus/sdk/build/predict/confirmOn.mjs"() {
    }
  });

  // node_modules/@colyseus/sdk/build/predict/Predictor.mjs
  function isReckonAttachConfig(cfg) {
    if (cfg === null || typeof cfg !== "object")
      return false;
    return Array.isArray(cfg.fields);
  }
  function warnNoInputClock() {
    if (__warnedNoInputClock) {
      return;
    }
    __warnedNoInputClock = true;
    console.warn("@colyseus/sdk Predict: room.clock isn't server-synced because the server room didn't call defineInput(). Server-time interpolation and lag compensation fall back to local time. Add defineInput() on the server room to enable them \u2014 or ignore this if you only need local smoothing.");
  }
  var RING_CAP, SLOT_V1, SLOT_AUX_V, SLOT_AUX_T, SLOT_PROFILE, SLOT_REF, SLOT_FIELD, SLOT_RING_HEAD, SLOT_RING_COUNT, SLOT_LERP_PREV, SLOT_RING_BASE, SLOT_STRIDE, GAP_RESUME_MULT, GAP_RESUME_PATCH_MULT, GAP_RESUME_MAX_MS, PROFILE_STRIDE, P_MODE, P_DELAY, P_SMOOTH_MS, P_MAX_EXTRAPOLATE, P_TICK_INTERVAL, P_SNAP, P_LERP_SMOOTH_MS, DEFAULTS_PROFILE, MODE_LERP, MODE_EXTRAPOLATE, MODE_DAMPED, MODE_RECKON, MODE_RAW, MODE_BOUND, MODE_CODES, SMOOTHING_DEFAULTS, RECKON_DEFAULTS, __predictAutoId, __warnedNoInputClock, _Predict, Predict;
  var init_Predictor = __esm({
    "node_modules/@colyseus/sdk/build/predict/Predictor.mjs"() {
      init_build2();
      init_predictedEventChannel();
      init_predictedSpawns();
      init_reconciler();
      init_simReconciler();
      init_InputHandle();
      init_drift();
      init_RoomClock();
      init_debug_channel();
      init_schema_reflect();
      init_confirmOn();
      RING_CAP = 16;
      SLOT_V1 = 0;
      SLOT_AUX_V = 1;
      SLOT_AUX_T = 2;
      SLOT_PROFILE = 3;
      SLOT_REF = 4;
      SLOT_FIELD = 5;
      SLOT_RING_HEAD = 6;
      SLOT_RING_COUNT = 7;
      SLOT_LERP_PREV = 8;
      SLOT_RING_BASE = 9;
      SLOT_STRIDE = SLOT_RING_BASE + RING_CAP * 2;
      GAP_RESUME_MULT = 3;
      GAP_RESUME_PATCH_MULT = 1.5;
      GAP_RESUME_MAX_MS = 250;
      PROFILE_STRIDE = 7;
      P_MODE = 0;
      P_DELAY = 1;
      P_SMOOTH_MS = 2;
      P_MAX_EXTRAPOLATE = 3;
      P_TICK_INTERVAL = 4;
      P_SNAP = 5;
      P_LERP_SMOOTH_MS = 6;
      DEFAULTS_PROFILE = 0;
      MODE_LERP = 0;
      MODE_EXTRAPOLATE = 1;
      MODE_DAMPED = 2;
      MODE_RECKON = 3;
      MODE_RAW = 4;
      MODE_BOUND = 5;
      MODE_CODES = {
        lerp: MODE_LERP,
        extrapolate: MODE_EXTRAPOLATE,
        damped: MODE_DAMPED,
        reckon: MODE_RECKON,
        raw: MODE_RAW
      };
      SMOOTHING_DEFAULTS = {
        mode: "lerp",
        delay: 100,
        smoothMs: 50,
        maxExtrapolate: 200,
        tickInterval: 0,
        snap: 0,
        angle: false
      };
      RECKON_DEFAULTS = {
        step: void 0,
        smoothMs: 50,
        substep: 16,
        snap: 0
      };
      __predictAutoId = 0;
      __warnedNoInputClock = false;
      _Predict = class _Predict {
        constructor(room, opts) {
          // Loose-typed callbacks wrapper. Forwards to `Callbacks.get(room)` whose
          // own overloads accept either `(key, cb)` for root state or
          // `(parent, key, cb)` for nested collections.
          __publicField(this, "callbacks");
          /** The construction input, kept for `sessionId` (a Room has one, a raw
           *  Decoder doesn't) — `confirmOn.mine` resolves against it. */
          __publicField(this, "sessionSource");
          // SoA storage for smoothing slots. `slotBuf` holds all slots packed at
          // `slotIdx * SLOT_STRIDE`. `slotByRef` maps refId → (field NAME → slot idx).
          // Keying the inner map by field name (not index) means the hot `value()`
          // read resolves a slot with two plain Map.gets and NEVER touches schema
          // metadata — no per-frame name→index resolution (that was a megamorphic
          // keyed load). `slotDetach[idx]` holds the listen()-returned unsubscribe
          // (parallel array, not packed in `slotBuf` since closures aren't numbers).
          // Recycled indices live in `freeSlots`; the buffer doubles when `slotCount`
          // outgrows capacity.
          //
          // Keyed on the schema's integer refId, not JS object identity — the same
          // key the wire protocol and a C / C# port would use. Entries are removed on
          // detach (which fires from onRemove before the decoder can recycle a
          // refId), so a reused refId never collides with a stale entry.
          __publicField(this, "slotBuf", new Float64Array(64 * SLOT_STRIDE));
          __publicField(this, "slotCount", 0);
          __publicField(this, "slotDetach", []);
          // Per-slot angle flag (parallel to slotDetach). Marks slots whose samples are
          // stored unwrapped so the interpolators handle the ±π seam — see `angle` option.
          __publicField(this, "slotAngle", []);
          __publicField(this, "freeSlots", []);
          __publicField(this, "slotByRef", /* @__PURE__ */ new Map());
          __publicField(this, "simByRef", /* @__PURE__ */ new Map());
          /** MODE_BOUND side table: overlay slot → its {@link BoundSlotEntry}. An
           *  entry here marks the slot as a controller overlay; teardown paths branch
           *  on membership (see untrackSlot / detachByRef / registerBound). */
          __publicField(this, "boundBySlot", /* @__PURE__ */ new Map());
          /** The one shared MODE_BOUND profile (lazily allocated). Bound slots carry
           *  no tunable params and the panel's per-controller cards come from
           *  {@link snapshotReconcilers}, so per-controller profiles would only
           *  accumulate (profiles are never freed — a respawn loop would leak them). */
          __publicField(this, "boundProfileIdx", -1);
          __publicField(this, "renderTime", 0);
          __publicField(this, "defaultMode");
          __publicField(this, "reckonDefaults");
          __publicField(this, "clock");
          /** Draw reckon entities on the clock's render timeline — see the
           *  `renderPresent` option on {@link PredictGetOptions}. */
          __publicField(this, "useRenderClock", false);
          // --- Room-wide fixed-step accumulator (drives reconciler input pacing) ------
          // The server's tick rate is one value per room, so one accumulator here is the
          // single source of truth: `tick(now)` converts elapsed render time into the
          // whole number of fixed input ticks due (returned to the caller's send loop).
          // `stepMs` is adopted from the first reconciler spawned (its input handle
          // advertises the server rate); until then no fixed step is known and `tick`
          // returns 0. (Render interpolation is NOT derived here — each reconciler eases
          // it off its own last-step time, so it holds correctly when that entity's input
          // pauses; see RollbackController.renderAlpha.)
          __publicField(this, "fixedStepMs");
          __publicField(this, "stepAcc", 0);
          __publicField(this, "lastFrameNow", -1);
          // Profile table. Profile 0 is the defaults (mutable via setDefaults).
          // Subsequent indices are frozen, value-deduped via `profileKeys`.
          __publicField(this, "profileBuf", new Float64Array(8 * PROFILE_STRIDE));
          __publicField(this, "profileCount", 0);
          __publicField(this, "profileKeys", /* @__PURE__ */ new Map());
          /**
           * Human label per profile, indexed by profile id. Set from the attach
           * group's key (collection name) so the debug panel can render one card per
           * group ("enemies", "players") instead of an anonymous, cross-wired
           * per-Predict mode toggle. The label is also part of the dedup key, so two
           * different groups never share a profile even if their params match —
           * tuning one group's card can't bleed into another's.
           */
          __publicField(this, "profileLabels", []);
          /**
           * Per-profile read function — resolved once at profile allocation (or
           * when `setDefaults`/`setProfile` flips a profile's mode) and stored
           * here. Slot reads dispatch via `profileComputers[profileIdx](slotIdx)`
           * instead of an `if (mode === ...)` chain at each `value()` call.
           *
           * Every mode reads purely from the slot: the slot's SLOT_REF / SLOT_FIELD
           * let `reckon` find its SimState and `raw` read SLOT_V1, so no instance or
           * field-name is threaded through. This pure `(slotId) -> number` shape is
           * exactly a C function-pointer table / C# delegate array.
           */
          __publicField(this, "profileComputers", []);
          /**
           * Track-event listeners. The debug bridge subscribes via the published
           * core's `onTrack`; on the cold attach path each `trackWithProfile` notifies
           * them with `(profileIdx, field)` so the bridge can build its profile→fields
           * view WITHOUT the engine holding any panel-shaped state. Empty in prod (no
           * debug registry ⇒ never subscribed), so the per-track notify is a length
           * check on a cold path.
           */
          __publicField(this, "trackListeners", []);
          /** Public name (shown in the debug panel and useful for logs). */
          __publicField(this, "name");
          __publicField(this, "disposeListeners", []);
          /**
           * Child primitives spawned by {@link defineEvent} / {@link spawns} /
           * {@link reconciler} / {@link sim} that this Predict drives from its own
           * {@link tick}. The Predict is the single
           * per-frame driver for the whole prediction stack — one `predict.tick(now)`
           * advances smoothing AND every controller AND prunes every event store, so
           * callers can't forget to tick/prune a child (a forgotten drive is a silent
           * visual bug). Children expose their own `tick`/`prune` for standalone use;
           * a `dead` child is dropped on the next tick.
           */
          __publicField(this, "driven", []);
          /**
           * Exponential smoothing toward the latest server value (`v1`). Reads
           * `smoothMs` from the slot's profile.
           */
          __publicField(this, "computeDamped", (slotIdx) => {
            const buf = this.slotBuf;
            const i = slotIdx * SLOT_STRIDE;
            const pBuf = this.profileBuf;
            const pBase = (buf[i + SLOT_PROFILE] | 0) * PROFILE_STRIDE;
            const now2 = this.renderTime;
            const v1 = buf[i + SLOT_V1];
            const lastT = buf[i + SLOT_AUX_T];
            const dtFrame = now2 - lastT;
            buf[i + SLOT_AUX_T] = now2;
            let damped = buf[i + SLOT_AUX_V];
            if (dtFrame > 0) {
              const tau = pBuf[pBase + P_SMOOTH_MS];
              const k = tau > 0 ? 1 - Math.exp(-dtFrame / tau) : 1;
              damped += (v1 - damped) * k;
              buf[i + SLOT_AUX_V] = damped;
            }
            return damped;
          });
          /**
           * Canonical entity interpolation:
           *   1. Render at `target = now - delay` (delay sized so the snapshot
           *      ring almost always brackets the target).
           *   2. Find the latest pair (k, k+1) with ts(k) <= target.
           *   3. Lerp between them. On underrun (target past newest snapshot) or
           *      warmup (only one snapshot), hold at the newest sample — *don't*
           *      extrapolate. Extrapolation here is what produced the "flickery"
           *      feel; bracketing changes happen at predictable render-time
           *      crossings, not at jittered packet arrivals.
           *   4. Optionally chase the result with an output spring (`smoothMs`,
           *      default 0 = off) — display-side velocity continuity for imperfect
           *      snapshot streams; see {@link SmoothingOptions.smoothMs}.
           */
          __publicField(this, "computeLerp", (slotIdx) => {
            const raw = this.computeLerpRaw(slotIdx);
            const buf = this.slotBuf;
            const i = slotIdx * SLOT_STRIDE;
            const tau = this.profileBuf[(buf[i + SLOT_PROFILE] | 0) * PROFILE_STRIDE + P_LERP_SMOOTH_MS];
            const now2 = this.renderTime;
            if (tau <= 0) {
              buf[i + SLOT_AUX_V] = raw;
              buf[i + SLOT_LERP_PREV] = raw;
              buf[i + SLOT_AUX_T] = now2;
              return raw;
            }
            const lastT = buf[i + SLOT_AUX_T];
            const dt = now2 - lastT;
            if (dt <= 0)
              return buf[i + SLOT_AUX_V];
            const u0 = buf[i + SLOT_LERP_PREV];
            const y0 = buf[i + SLOT_AUX_V];
            const kdt = dt / tau;
            const trail = (raw - u0) / kdt;
            const y = raw - trail + (y0 - u0 + trail) * Math.exp(-kdt);
            buf[i + SLOT_AUX_V] = y;
            buf[i + SLOT_LERP_PREV] = raw;
            buf[i + SLOT_AUX_T] = now2;
            return y;
          });
          /**
           * Ring-driven forward projection with predict-then-smooth output EMA.
           *   1. Anchor on the ring's newest snapshot.
           *   2. Slope from a 2-step lookback in the ring (~2 tick intervals)
           *      when available, else last-2 fallback.
           *   3. raw = anchor + slope · clamp(now − anchor.t, 0, maxExtrapolate).
           *   4. EMA-blend raw → smoothed using `smoothMs` (0 disables → return raw).
           */
          __publicField(this, "computeExtrapolate", (slotIdx) => {
            const buf = this.slotBuf;
            const i = slotIdx * SLOT_STRIDE;
            const pBuf = this.profileBuf;
            const pBase = (buf[i + SLOT_PROFILE] | 0) * PROFILE_STRIDE;
            const now2 = this.renderTime;
            const count = buf[i + SLOT_RING_COUNT] | 0;
            if (count === 0)
              return buf[i + SLOT_V1];
            const head = buf[i + SLOT_RING_HEAD] | 0;
            const ringBase = i + SLOT_RING_BASE;
            const start = (head - count + RING_CAP) % RING_CAP;
            const newestPhys = (start + count - 1) % RING_CAP;
            const newestOff = ringBase + newestPhys * 2;
            const newestT = buf[newestOff];
            const newestV = buf[newestOff + 1];
            let raw;
            if (count === 1) {
              raw = newestV;
            } else {
              const steps = count >= 3 ? 2 : 1;
              const lbPhys = (start + count - 1 - steps + RING_CAP) % RING_CAP;
              const lbOff = ringBase + lbPhys * 2;
              const lbT = buf[lbOff];
              const lbV = buf[lbOff + 1];
              const dt = newestT - lbT;
              if (dt <= 0) {
                raw = newestV;
              } else {
                const slope = (newestV - lbV) / dt;
                const maxExt = pBuf[pBase + P_MAX_EXTRAPOLATE];
                let ahead = now2 - newestT;
                if (ahead < 0)
                  ahead = 0;
                else if (ahead > maxExt)
                  ahead = maxExt;
                raw = newestV + slope * ahead;
              }
            }
            const lastT = buf[i + SLOT_AUX_T];
            buf[i + SLOT_AUX_T] = now2;
            const tau = pBuf[pBase + P_SMOOTH_MS];
            if (tau <= 0) {
              buf[i + SLOT_AUX_V] = raw;
              return raw;
            }
            const dtFrame = now2 - lastT;
            let smoothed = buf[i + SLOT_AUX_V];
            if (dtFrame > 0) {
              const k = 1 - Math.exp(-dtFrame / tau);
              smoothed += (raw - smoothed) * k;
              buf[i + SLOT_AUX_V] = smoothed;
            }
            return smoothed;
          });
          /**
           * Dead-reckoning dispatch. Recovers (refId, fieldId) from the slot, finds
           * the `SimState` registered by `trackStepped`, and runs predict-then-smooth.
           * If the slot's profile flipped to reckon at runtime but no SimState was
           * ever allocated (e.g. attach was smoothing-only), falls back to the latest
           * server value mirrored in SLOT_V1 — degraded but functional, no object
           * access.
           */
          __publicField(this, "computeReckon", (slotIdx) => {
            const buf = this.slotBuf;
            const i = slotIdx * SLOT_STRIDE;
            const refId = buf[i + SLOT_REF];
            const fieldId = buf[i + SLOT_FIELD] | 0;
            const sim = this.simByRef.get(refId);
            if (sim !== void 0) {
              const pos = fieldId < sim.posOf.length ? sim.posOf[fieldId] : -1;
              if (pos >= 0)
                return this.applySimulation(sim, pos);
            }
            return buf[i + SLOT_V1];
          });
          /**
           * Raw dispatch — return the latest server value as-is, no smoothing/
           * prediction. SLOT_V1 mirrors the latest sample on every update, so this
           * needs no object access. The slot ring still receives samples from the
           * listener (so a panel flip back to a smoothing mode works without
           * re-attach), but they're unused while raw is active.
           */
          __publicField(this, "computeRaw", (slotIdx) => {
            return this.slotBuf[slotIdx * SLOT_STRIDE + SLOT_V1];
          });
          /**
           * Bound-overlay dispatch — the slot's value is a rollback controller's
           * interpolated + smooth-corrected pose read (`ctrl.value(poseKey)`). Same
           * dispatch class as reckon's `simByRef` read: one side-table lookup, then
           * the controller read — which also runs the read-before-pump bookkeeping,
           * so `predict.value(entity, f)` and `me.value(f)` warn identically.
           */
          __publicField(this, "computeBound", (slotIdx) => {
            const e = this.boundBySlot.get(slotIdx);
            return e !== void 0 ? e.ctrl.value(e.key) : this.slotBuf[slotIdx * SLOT_STRIDE + SLOT_V1];
          });
          this.callbacks = Callbacks.get(room);
          this.sessionSource = room;
          const { clock, ...rest } = opts;
          this.defaultMode = rest.mode ?? "lerp";
          const isSmoothingDefault = this.defaultMode !== "reckon" && this.defaultMode !== "raw";
          const initial = isSmoothingDefault ? (() => {
            const s = rest;
            return {
              mode: s.mode ?? SMOOTHING_DEFAULTS.mode,
              delay: s.delay ?? SMOOTHING_DEFAULTS.delay,
              smoothMs: s.smoothMs ?? SMOOTHING_DEFAULTS.smoothMs,
              maxExtrapolate: s.maxExtrapolate ?? SMOOTHING_DEFAULTS.maxExtrapolate,
              tickInterval: s.tickInterval ?? SMOOTHING_DEFAULTS.tickInterval,
              snap: s.snap ?? SMOOTHING_DEFAULTS.snap,
              angle: s.angle ?? SMOOTHING_DEFAULTS.angle
            };
          })() : { ...SMOOTHING_DEFAULTS };
          const lerpSmoothMs = isSmoothingDefault ? rest.smoothMs ?? 0 : 0;
          const dIdx = this.allocProfile(this.defaultMode, initial.delay, initial.smoothMs, lerpSmoothMs, initial.maxExtrapolate, initial.tickInterval, initial.snap, false);
          if (dIdx !== DEFAULTS_PROFILE) {
            throw new Error("Predict: defaults profile must be at index 0");
          }
          if (this.defaultMode === "reckon") {
            const r = rest;
            this.reckonDefaults = {
              step: r.step,
              smoothMs: r.smoothMs ?? RECKON_DEFAULTS.smoothMs,
              substep: r.substep ?? RECKON_DEFAULTS.substep,
              snap: r.snap ?? RECKON_DEFAULTS.snap
            };
          } else {
            this.reckonDefaults = { ...RECKON_DEFAULTS };
          }
          this.clock = clock ?? room.clock ?? void 0;
          this.useRenderClock = rest.renderPresent !== false;
          if (this.clock === NULL_CLOCK) {
            warnNoInputClock();
          }
          this.name = rest.name ?? `predict#${++__predictAutoId}`;
          publishDebug("predict", this.makeCoreHandle());
        }
        /**
         * Factory mirroring `Callbacks.get(room)`. Each call returns a fresh
         * Predict — instantiate multiple for side-by-side comparison overlays.
         * `TState` is inferred from `room.state` so `attachAll(key, config)` can
         * narrow `key` to the root state's collection-valued properties.
         */
        static get(room, opts = {}) {
          return new _Predict(room, opts);
        }
        /**
         * Predictor's current default mode. Reflects mutations via {@link setDefaults}
         * (and therefore the SDK debug panel), so consumers that need to react to
         * mode changes can read this each frame.
         */
        get mode() {
          return this.defaultMode;
        }
        /**
         * The "present" instant provider for reckon horizons + time-sampling (the
         * `forwardMs` snapshot-age and the `elapsedMs` absolute clock). Unless
         * {@link PredictGetOptions.renderPresent} was set `false`, and when the clock
         * implements {@link RoomClockLike.renderNow}, it's the slew-smoothed render
         * timeline; otherwise the raw {@link RoomClockLike.serverNow}. `undefined`
         * with no clock — reckon attaches then require explicit
         * forwardMs/elapsedMs. Resolved once on the cold attach path.
         *
         * The lag-comp read (`valueAt` with an explicit `when`) never goes through
         * here, so hit stamps stay on `serverNow()` even with render-present on.
         */
        presentFn() {
          const clock = this.clock;
          if (!clock) {
            return void 0;
          }
          return this.useRenderClock && clock.renderNow ? clock.renderNow.bind(clock) : clock.serverNow.bind(clock);
        }
        // --- Core introspection handle ---------------------------------------------
        makeCoreHandle() {
          return {
            name: this.name,
            mode: () => this.defaultMode,
            smoothingDefaults: () => this.readSmoothingDefaults(),
            reckonDefaults: () => ({ ...this.reckonDefaults }),
            reconcilers: () => this.snapshotReconcilers(),
            // Every attached instance owns ≥1 smoothing slot, so the slot map's key
            // count IS the attached-instance count — no separate bookkeeping needed.
            attachedCount: () => this.slotByRef.size,
            setDefaults: (opts) => this.setDefaults(opts),
            profiles: () => this.snapshotProfiles(),
            setProfile: (id, opts) => this.setProfile(id, opts),
            onTrack: (cb) => {
              this.trackListeners.push(cb);
              return () => {
                const i = this.trackListeners.indexOf(cb);
                if (i >= 0)
                  this.trackListeners.splice(i, 1);
              };
            },
            onDispose: (cb) => {
              this.disposeListeners.push(cb);
              return () => {
                const i = this.disposeListeners.indexOf(cb);
                if (i >= 0)
                  this.disposeListeners.splice(i, 1);
              };
            }
          };
        }
        /** Drift telemetry for each driven Reconciler/SimReconciler (duck-typed by
         *  the presence of `drift`), for the debug panel. Event/spawn stores in the
         *  same `driven` list have no `drift` and are skipped. */
        snapshotReconcilers() {
          const out = [];
          let i = 0;
          for (const d of this.driven) {
            const r = d;
            if (!r.drift) {
              continue;
            }
            const tol = r.warnTolerance;
            out.push({
              label: `reconciler #${i++}`,
              status: classifyDrift(r.drift, tol),
              severity: tol !== void 0 && tol > 0 ? r.drift.ema / tol : void 0,
              ema: r.drift.ema,
              peak: r.drift.peak,
              lastCorrectionMag: r.lastCorrectionMag ?? 0,
              reconcileSeq: r.reconcileSeq ?? 0
            });
          }
          return out;
        }
        readSmoothingDefaults() {
          const p = this.profileBuf;
          const b = DEFAULTS_PROFILE * PROFILE_STRIDE;
          const m = p[b + P_MODE] | 0;
          const mode = m === MODE_LERP ? "lerp" : m === MODE_EXTRAPOLATE ? "extrapolate" : m === MODE_DAMPED ? "damped" : m === MODE_RECKON ? "reckon" : "raw";
          return {
            mode,
            delay: p[b + P_DELAY],
            smoothMs: p[b + P_SMOOTH_MS],
            lerpSmoothMs: p[b + P_LERP_SMOOTH_MS],
            maxExtrapolate: p[b + P_MAX_EXTRAPOLATE],
            tickInterval: p[b + P_TICK_INTERVAL],
            snap: p[b + P_SNAP]
          };
        }
        /**
         * Look up or allocate a profile matching the given values. With
         * `dedup=true`, an identical existing profile is reused — so an attachAll
         * over 1000 entities with the same per-field config still allocates one
         * profile, not 1000.
         */
        allocProfile(mode, delay, smoothMs, lerpSmoothMs, maxExtrapolate, tickInterval, snap, dedup, label) {
          const modeCode = typeof mode === "number" ? mode : MODE_CODES[mode];
          let key = "";
          if (dedup) {
            key = `${label ?? ""}|${modeCode}|${delay}|${smoothMs}|${lerpSmoothMs}|${maxExtrapolate}|${tickInterval}|${snap}`;
            const existing = this.profileKeys.get(key);
            if (existing !== void 0)
              return existing;
          }
          const idx = this.profileCount++;
          const needed = (idx + 1) * PROFILE_STRIDE;
          if (needed > this.profileBuf.length) {
            const grown = new Float64Array(this.profileBuf.length * 2);
            grown.set(this.profileBuf);
            this.profileBuf = grown;
          }
          const base = idx * PROFILE_STRIDE;
          this.profileBuf[base + P_MODE] = modeCode;
          this.profileBuf[base + P_DELAY] = delay;
          this.profileBuf[base + P_SMOOTH_MS] = smoothMs;
          this.profileBuf[base + P_LERP_SMOOTH_MS] = lerpSmoothMs;
          this.profileBuf[base + P_MAX_EXTRAPOLATE] = maxExtrapolate;
          this.profileBuf[base + P_TICK_INTERVAL] = tickInterval;
          this.profileBuf[base + P_SNAP] = snap;
          this.profileLabels[idx] = label;
          this.profileComputers[idx] = this.computerForMode(modeCode);
          if (dedup)
            this.profileKeys.set(key, idx);
          return idx;
        }
        computerForMode(modeCode) {
          if (modeCode === MODE_LERP)
            return this.computeLerp;
          if (modeCode === MODE_EXTRAPOLATE)
            return this.computeExtrapolate;
          if (modeCode === MODE_DAMPED)
            return this.computeDamped;
          if (modeCode === MODE_RECKON)
            return this.computeReckon;
          if (modeCode === MODE_BOUND)
            return this.computeBound;
          return this.computeRaw;
        }
        /**
         * Resolve a per-track opts shape to a profile index.
         *   - empty opts (no own keys) → defaults profile (0). The slot follows
         *     setDefaults mutations.
         *   - non-empty opts that, after merging with current defaults, match
         *     defaults exactly → defaults profile (0). Equivalent intent, same
         *     internal state.
         *   - non-empty opts that differ from defaults → frozen profile, value-
         *     deduped via `profileKeys`. The slot does NOT follow later
         *     setDefaults mutations (the override is "frozen").
         */
        profileFromOpts(opts) {
          if (opts.mode === void 0 && opts.delay === void 0 && opts.smoothMs === void 0 && opts.maxExtrapolate === void 0 && opts.tickInterval === void 0 && opts.snap === void 0) {
            return DEFAULTS_PROFILE;
          }
          const d = this.readSmoothingDefaults();
          const mode = opts.mode ?? d.mode;
          const delay = opts.delay ?? d.delay;
          const smoothMs = opts.smoothMs ?? d.smoothMs;
          const lerpSmoothMs = opts.smoothMs ?? d.lerpSmoothMs;
          const maxExtrapolate = opts.maxExtrapolate ?? d.maxExtrapolate;
          const tickInterval = opts.tickInterval ?? d.tickInterval;
          const snap = opts.snap ?? d.snap;
          if (mode === d.mode && delay === d.delay && smoothMs === d.smoothMs && lerpSmoothMs === d.lerpSmoothMs && maxExtrapolate === d.maxExtrapolate && tickInterval === d.tickInterval && snap === d.snap) {
            return DEFAULTS_PROFILE;
          }
          return this.allocProfile(mode, delay, smoothMs, lerpSmoothMs, maxExtrapolate, tickInterval, snap, true);
        }
        /**
         * Allocate (or reuse, within the same `label`) the profile for an attach
         * group. Unlike {@link profileFromOpts}, this NEVER collapses onto the
         * mutable default profile #0 — each labeled group owns its own profile so
         * the debug panel can tune it in isolation (the fix for the "changing the
         * enemies card moved the players" cross-wire). All children of one
         * `attachAll` share the profile (same label + params ⇒ deduped); different
         * groups never do.
         */
        groupProfile(opts, label) {
          const d = this.readSmoothingDefaults();
          const mode = opts.mode ?? this.defaultMode;
          return this.allocProfile(mode, opts.delay ?? d.delay, opts.smoothMs ?? d.smoothMs, opts.smoothMs ?? d.lerpSmoothMs, opts.maxExtrapolate ?? d.maxExtrapolate, opts.tickInterval ?? d.tickInterval, opts.snap ?? d.snap, true, label);
        }
        /**
         * Mutate the Predict's default options. Within the same mode family
         * (smoothing modes are interchangeable; reckon is its own family). Throws
         * on cross-family switches — create a new Predict instead.
         *
         * Mutations take effect on the next frame for every slot that attached
         * with a default-shaped config (e.g. `{ x: {}, y: {} }`); attaches that
         * explicitly overrode a field (e.g. `{ x: { delay: 50 } }`) snapshot
         * their settings at attach time and are unaffected.
         *
         * Mode flips can cross families freely. The defaults profile (id 0)
         * always encodes the current mode (any of the five), and its computer is
         * swapped in lock-step so `value()` dispatches correctly without further
         * branching.
         */
        setDefaults(opts) {
          const newMode = opts.mode;
          if (newMode !== void 0) {
            this.defaultMode = newMode;
            const base2 = DEFAULTS_PROFILE * PROFILE_STRIDE;
            const code = MODE_CODES[newMode];
            this.profileBuf[base2 + P_MODE] = code;
            this.profileComputers[DEFAULTS_PROFILE] = this.computerForMode(code);
          }
          const s = opts;
          const base = DEFAULTS_PROFILE * PROFILE_STRIDE;
          const p = this.profileBuf;
          if (s.delay !== void 0)
            p[base + P_DELAY] = s.delay;
          if (s.smoothMs !== void 0) {
            p[base + P_SMOOTH_MS] = s.smoothMs;
            p[base + P_LERP_SMOOTH_MS] = s.smoothMs;
          }
          if (s.maxExtrapolate !== void 0)
            p[base + P_MAX_EXTRAPOLATE] = s.maxExtrapolate;
          if (s.tickInterval !== void 0)
            p[base + P_TICK_INTERVAL] = s.tickInterval;
          if (s.snap !== void 0) {
            p[base + P_SNAP] = s.snap;
            this.reckonDefaults.snap = s.snap;
          }
          const r = opts;
          if (r.step !== void 0)
            this.reckonDefaults.step = r.step;
          if (r.smoothMs !== void 0)
            this.reckonDefaults.smoothMs = r.smoothMs;
          if (r.substep !== void 0)
            this.reckonDefaults.substep = r.substep;
        }
        /**
         * Snapshot every profile currently registered with this Predict. Profiles
         * include the defaults (id 0) plus one per unique `(mode, opts)` tuple that's
         * been frozen by per-field attach overrides. Returns engine state only — the
         * profile → field-names mapping the panel shows is derived by the debug
         * bridge from the `onTrack` stream, not here.
         */
        snapshotProfiles() {
          const out = [];
          for (let i = 0; i < this.profileCount; i++) {
            const base = i * PROFILE_STRIDE;
            const m = this.profileBuf[base + P_MODE] | 0;
            if (m === MODE_BOUND)
              continue;
            const mode = m === MODE_LERP ? "lerp" : m === MODE_EXTRAPOLATE ? "extrapolate" : m === MODE_DAMPED ? "damped" : m === MODE_RECKON ? "reckon" : "raw";
            out.push({
              id: i,
              isDefault: i === DEFAULTS_PROFILE,
              label: this.profileLabels[i],
              mode,
              delay: this.profileBuf[base + P_DELAY],
              // Report the smoothMs the ACTIVE mode reads (lerp's spring vs
              // damped/extrapolate's rate) — the panel slider round-trips it.
              smoothMs: this.profileBuf[base + (m === MODE_LERP ? P_LERP_SMOOTH_MS : P_SMOOTH_MS)],
              maxExtrapolate: this.profileBuf[base + P_MAX_EXTRAPOLATE],
              tickInterval: this.profileBuf[base + P_TICK_INTERVAL],
              snap: this.profileBuf[base + P_SNAP]
            });
          }
          return out;
        }
        /**
         * Mutate one profile in place. Used by the debug panel's per-profile
         * controls. Setting `mode` swaps the cached `profileComputers[id]` in
         * lock-step so slot reads pick the new dispatch immediately.
         */
        setProfile(id, opts) {
          if (id < 0 || id >= this.profileCount)
            return;
          const base = id * PROFILE_STRIDE;
          const p = this.profileBuf;
          if ((p[base + P_MODE] | 0) === MODE_BOUND)
            return;
          if (opts.mode !== void 0) {
            const code = MODE_CODES[opts.mode];
            p[base + P_MODE] = code;
            this.profileComputers[id] = this.computerForMode(code);
            if (id === DEFAULTS_PROFILE)
              this.defaultMode = opts.mode;
          }
          if (opts.delay !== void 0)
            p[base + P_DELAY] = opts.delay;
          if (opts.smoothMs !== void 0) {
            p[base + P_SMOOTH_MS] = opts.smoothMs;
            p[base + P_LERP_SMOOTH_MS] = opts.smoothMs;
          }
          if (opts.maxExtrapolate !== void 0)
            p[base + P_MAX_EXTRAPOLATE] = opts.maxExtrapolate;
          if (opts.tickInterval !== void 0)
            p[base + P_TICK_INTERVAL] = opts.tickInterval;
          if (opts.snap !== void 0)
            p[base + P_SNAP] = opts.snap;
        }
        /**
         * Tear down all subscriptions. Detaches every attached instance, frees
         * smoothing slots, removes the Predict from the debug registry, and
         * invokes onDispose listeners.
         */
        dispose() {
          for (const refId of /* @__PURE__ */ new Set([...this.slotByRef.keys(), ...this.simByRef.keys()]))
            this.detachByRef(refId);
          this.trackListeners.length = 0;
          for (const d of this.driven.splice(0))
            d.dispose?.();
          for (const cb of this.disposeListeners.splice(0))
            cb();
        }
        // --- Low-level smoothing primitives ----------------------------------------
        /**
         * @internal Low-level primitive — track one numeric field for smoothing.
         * Most consumers should use {@link attach} / {@link attachAll}; this is
         * the underlying mechanism the high-level paths build on, exposed for
         * advanced per-field control or when integrating with frameworks that
         * already manage their own attach lifecycle.
         */
        track(instance, field, opts = {}) {
          return this.trackWithProfile(instance, field, this.profileFromOpts(opts), opts.angle ?? false);
        }
        /**
         * @internal Track `field` under an explicit, pre-resolved profile. The
         * attach path uses this so a whole group shares ONE labeled profile
         * instead of each field re-resolving (and possibly collapsing onto the
         * mutable default #0). The read/sample hot path is identical either way —
         * the slot just stores whichever profile id it's given.
         */
        trackWithProfile(instance, field, profileIdx, angle = false) {
          const refId = refIdOf(instance);
          if (refId === void 0) {
            throw new Error("Predict.track(): instance has no refId \u2014 track/attach must run AFTER the decoder delivers the instance (e.g. inside onAdd).");
          }
          const fieldId = fieldIndexOf(instance, field);
          const initial = instance[field] ?? 0;
          let boundOver;
          const existingIdx = this.slotByRef.get(refId)?.get(field);
          if (existingIdx !== void 0) {
            boundOver = this.boundBySlot.get(existingIdx);
            if (boundOver !== void 0)
              this.freeStash(boundOver);
            else
              this.untrackSlot(refId, field);
          }
          const slotIdx = this.allocSlot();
          const buf = this.slotBuf;
          const base = slotIdx * SLOT_STRIDE;
          buf[base + SLOT_V1] = initial;
          buf[base + SLOT_AUX_V] = initial;
          buf[base + SLOT_AUX_T] = performance.now();
          buf[base + SLOT_LERP_PREV] = initial;
          buf[base + SLOT_PROFILE] = profileIdx;
          buf[base + SLOT_REF] = refId;
          buf[base + SLOT_FIELD] = fieldId;
          buf[base + SLOT_RING_HEAD] = 0;
          buf[base + SLOT_RING_COUNT] = 0;
          this.slotAngle[slotIdx] = angle;
          if (boundOver !== void 0) {
            boundOver.stash = slotIdx;
          } else {
            let perRef = this.slotByRef.get(refId);
            if (perRef === void 0) {
              perRef = /* @__PURE__ */ new Map();
              this.slotByRef.set(refId, perRef);
            }
            perRef.set(field, slotIdx);
          }
          for (let li = 0; li < this.trackListeners.length; li++) {
            this.trackListeners[li](profileIdx, field);
          }
          const detach = this.callbacks.listen(
            instance,
            field,
            (current) => {
              const now2 = this.clock && this.clock.lastServerTime() > 0 ? this.clock.lastServerTime() : performance.now();
              const b = this.slotBuf;
              const i = slotIdx * SLOT_STRIDE;
              if (angle) {
                const prev = b[i + SLOT_V1];
                current = prev + Math.atan2(Math.sin(current - prev), Math.cos(current - prev));
              }
              const pBase = (b[i + SLOT_PROFILE] | 0) * PROFILE_STRIDE;
              const tickInterval = this.profileBuf[pBase + P_TICK_INTERVAL];
              let head = b[i + SLOT_RING_HEAD] | 0;
              let count = b[i + SLOT_RING_COUNT] | 0;
              const snapDelta = this.profileBuf[pBase + P_SNAP];
              if (snapDelta > 0 && count > 0 && Math.abs(current - b[i + SLOT_V1]) > snapDelta) {
                head = 0;
                count = 0;
                b[i + SLOT_AUX_V] = current;
                b[i + SLOT_LERP_PREV] = current;
              }
              const lastT1 = count === 0 ? Number.NEGATIVE_INFINITY : b[i + SLOT_RING_BASE + (head === 0 ? RING_CAP - 1 : head - 1) * 2];
              let snapT = now2;
              if (tickInterval > 0 && isFinite(lastT1)) {
                const elapsed = now2 - lastT1;
                const ticks = elapsed > 0 ? Math.max(1, Math.round(elapsed / tickInterval)) : 1;
                snapT = lastT1 + ticks * tickInterval;
                const cap = now2 + tickInterval;
                if (snapT > cap)
                  snapT = cap;
              }
              b[i + SLOT_V1] = current;
              const ringBase = i + SLOT_RING_BASE;
              if (count >= 2 && isFinite(lastT1)) {
                const h1 = head === 0 ? RING_CAP - 1 : head - 1;
                const h2 = h1 === 0 ? RING_CAP - 1 : h1 - 1;
                const lastInterval = lastT1 - b[ringBase + h2 * 2];
                const patchMs = this.clock?.patchInterval ? this.clock.patchInterval() : 0;
                const span = patchMs > 0 ? patchMs : lastInterval;
                const trigger = patchMs > 0 ? GAP_RESUME_PATCH_MULT * patchMs : GAP_RESUME_MULT * lastInterval;
                if (span > 0 && snapT - lastT1 > trigger) {
                  const resumeSpan = span < GAP_RESUME_MAX_MS ? span : GAP_RESUME_MAX_MS;
                  const sOff = ringBase + head * 2;
                  b[sOff] = snapT - resumeSpan;
                  b[sOff + 1] = b[ringBase + h1 * 2 + 1];
                  head = head + 1 >= RING_CAP ? 0 : head + 1;
                  if (count < RING_CAP)
                    count++;
                }
              }
              const off = ringBase + head * 2;
              b[off] = snapT;
              b[off + 1] = current;
              b[i + SLOT_RING_HEAD] = head + 1 >= RING_CAP ? 0 : head + 1;
              if (count < RING_CAP)
                b[i + SLOT_RING_COUNT] = count + 1;
            },
            /* immediate */
            true
          );
          this.slotDetach[slotIdx] = detach;
          return () => this.untrackSlot(refId, field);
        }
        /**
         * @internal Counterpart to {@link track}. Most consumers should use
         * {@link detach} / {@link attachAll}'s onRemove subscription instead.
         */
        untrack(instance, field) {
          const refId = refIdOf(instance);
          if (refId === void 0)
            return;
          this.untrackSlot(refId, field);
        }
        untrackSlot(refId, field) {
          const perRef = this.slotByRef.get(refId);
          const slotIdx = perRef?.get(field);
          if (slotIdx === void 0)
            return;
          const bound = this.boundBySlot.get(slotIdx);
          if (bound !== void 0) {
            this.freeStash(bound);
            return;
          }
          this.slotDetach[slotIdx]?.();
          this.slotDetach[slotIdx] = void 0;
          this.freeSlots.push(slotIdx);
          perRef.delete(field);
          if (perRef.size === 0)
            this.slotByRef.delete(refId);
        }
        /** Free a bound entry's stashed passive slot (detach its listener). */
        freeStash(entry) {
          if (entry.stash < 0)
            return;
          this.slotDetach[entry.stash]?.();
          this.slotDetach[entry.stash] = void 0;
          this.freeSlots.push(entry.stash);
          entry.stash = -1;
        }
        allocSlot() {
          if (this.freeSlots.length > 0)
            return this.freeSlots.pop();
          const idx = this.slotCount++;
          const needed = (idx + 1) * SLOT_STRIDE;
          if (needed > this.slotBuf.length) {
            const grown = new Float64Array(this.slotBuf.length * 2);
            grown.set(this.slotBuf);
            this.slotBuf = grown;
          }
          return idx;
        }
        // --- Bound overlay (predict.value ← rollback controllers) -------------------
        /**
         * Install a MODE_BOUND overlay slot for each (source, numeric field) a
         * rollback controller predicts, so `predict.value(source, field)` reads the
         * controller's interpolated + smooth-corrected pose — the same idiom as
         * every passively-smoothed entity. A pre-existing passive slot (e.g. the
         * local player inside an `attachAll` lerp group) is STASHED — its field
         * listener stays subscribed and samples keep landing in its ring — and
         * restored when the controller disposes, so lerp resumes seamlessly.
         *
         * Returns the unregister (run on the controller's dispose): frees the
         * overlay slots and restores (or deletes) each mapping.
         */
        registerBound(ctrl, source, fields, poseKeys, profileIdx) {
          const refId = refIdOf(source);
          let perRef = this.slotByRef.get(refId);
          if (perRef === void 0) {
            perRef = /* @__PURE__ */ new Map();
            this.slotByRef.set(refId, perRef);
          }
          const slots = [];
          for (let k = 0; k < fields.length; k++) {
            const field = fields[k];
            const existing = perRef.get(field);
            let stash = -1;
            if (existing !== void 0) {
              const prior = this.boundBySlot.get(existing);
              if (prior !== void 0) {
                console.warn(`@colyseus/sdk Predict: "${field}" (refId ${refId}) is already bound to a controller \u2014 the newer registration wins.`);
                stash = prior.stash;
                this.boundBySlot.delete(existing);
                this.freeSlots.push(existing);
              } else {
                stash = existing;
              }
            }
            const slotIdx = this.allocSlot();
            const buf = this.slotBuf;
            const base = slotIdx * SLOT_STRIDE;
            const initial = source[field] ?? 0;
            buf[base + SLOT_V1] = initial;
            buf[base + SLOT_AUX_V] = initial;
            buf[base + SLOT_AUX_T] = 0;
            buf[base + SLOT_LERP_PREV] = initial;
            buf[base + SLOT_PROFILE] = profileIdx;
            buf[base + SLOT_REF] = refId;
            buf[base + SLOT_FIELD] = fieldIndexOf(source, field);
            buf[base + SLOT_RING_HEAD] = 0;
            buf[base + SLOT_RING_COUNT] = 0;
            this.slotAngle[slotIdx] = false;
            this.boundBySlot.set(slotIdx, { ctrl, key: poseKeys[k], stash });
            perRef.set(field, slotIdx);
            slots.push(slotIdx);
            for (let li = 0; li < this.trackListeners.length; li++) {
              this.trackListeners[li](profileIdx, field);
            }
          }
          return () => {
            for (let k = 0; k < slots.length; k++) {
              const slotIdx = slots[k];
              const entry = this.boundBySlot.get(slotIdx);
              if (entry === void 0 || entry.ctrl !== ctrl)
                continue;
              this.boundBySlot.delete(slotIdx);
              this.freeSlots.push(slotIdx);
              const pr = this.slotByRef.get(refId);
              if (pr?.get(fields[k]) === slotIdx) {
                if (entry.stash >= 0) {
                  pr.set(fields[k], entry.stash);
                } else {
                  pr.delete(fields[k]);
                  if (pr.size === 0)
                    this.slotByRef.delete(refId);
                }
              }
            }
          };
        }
        /** Wire a just-spawned controller's bound instances into the `value()`
         *  overlay (all controllers share the one MODE_BOUND profile — the side
         *  table, not the profile, carries the per-slot backing) and arrange the
         *  restore on its dispose. No-op for controllers with nothing bound (opaque
         *  sim worlds, plain-fixture reconcilers). */
        installBoundOverlay(ctrl) {
          const offs = [];
          for (const reg of ctrl.boundRegistrations) {
            if (reg.fields.length === 0 || refIdOf(reg.source) === void 0)
              continue;
            if (this.boundProfileIdx < 0) {
              this.boundProfileIdx = this.allocProfile(MODE_BOUND, 0, 0, 0, 0, 0, 0, false, "bound");
            }
            offs.push(this.registerBound(ctrl, reg.source, reg.fields, reg.poseKeys, this.boundProfileIdx));
          }
          if (offs.length > 0)
            ctrl.onDisposed(() => {
              for (const off of offs)
                off();
            });
        }
        /**
         * @internal Low-level dead-reckoning primitive — forward-simulates
         * `instance` using a step function with scratch-snapshot + substep loop +
         * predict-then-smooth on read. Most consumers should pass a reckon
         * attach config to {@link attach} / {@link attachAll}; this is the
         * underlying implementation, exposed for cases where the declarative
         * config shape doesn't fit.
         */
        trackStepped(instance, opts) {
          const substep = opts.substep ?? 16;
          const fields = opts.fields;
          const fieldIds = fields.map((f) => fieldIndexOf(instance, f));
          const step = opts.step;
          const clock = this.clock;
          const present = this.presentFn();
          const forwardMs = opts.forwardMs ?? (present ? () => {
            const stamp = clock.lastServerTime();
            return stamp > 0 ? Math.max(0, present() - stamp) : 0;
          } : () => 0);
          const elapsedMs = opts.elapsedMs ?? (present ?? (() => performance.now()));
          const liveValues = instance[$VALUES];
          const fastPathOk = opts.snapshot === void 0 && Array.isArray(liveValues) && fieldIds.every((id) => id >= 0 && id < liveValues.length);
          let advance;
          if (fastPathOk) {
            const scratch = new instance.constructor();
            const sv = scratch[$VALUES];
            advance = (live, fwd, out, endElapsed) => {
              const lv = live[$VALUES];
              for (let i = 0; i < lv.length; i++)
                sv[i] = lv[i];
              let remaining = fwd;
              let elapsed = endElapsed - fwd;
              while (remaining > 0) {
                const stepMs = remaining < substep ? remaining : substep;
                elapsed += stepMs;
                step(scratch, stepMs / 1e3, elapsed);
                remaining -= stepMs;
              }
              for (let k = 0; k < fieldIds.length; k++)
                out[k] = sv[fieldIds[k]];
            };
          } else {
            const fieldNames = scalarFieldNamesOf(instance);
            const snapshotFn = opts.snapshot ?? (fieldNames.length > 0 ? makeUnrolledSnapshot(fieldNames) : (e) => ({ ...e }));
            const names = [...fields];
            advance = (live, fwd, out, endElapsed) => {
              const scratch = snapshotFn(live);
              let remaining = fwd;
              let elapsed = endElapsed - fwd;
              while (remaining > 0) {
                const stepMs = remaining < substep ? remaining : substep;
                elapsed += stepMs;
                step(scratch, stepMs / 1e3, elapsed);
                remaining -= stepMs;
              }
              for (let k = 0; k < names.length; k++)
                out[k] = scratch[names[k]];
            };
          }
          return this.trackSimulated(instance, {
            fields,
            forwardMs,
            elapsedMs,
            smoothMs: opts.smoothMs,
            snap: opts.snap,
            advance
          });
        }
        trackSimulated(instance, opts) {
          const refId = refIdOf(instance);
          if (refId === void 0) {
            throw new Error("Predict.trackStepped(): instance has no refId \u2014 must run AFTER the decoder delivers the instance (e.g. inside onAdd).");
          }
          const fields = opts.fields;
          const n = fields.length;
          const fieldIds = fields.map((f) => fieldIndexOf(instance, f));
          let maxId = 0;
          for (const id of fieldIds)
            if (id > maxId)
              maxId = id;
          const posOf = new Int8Array(maxId + 1).fill(-1);
          for (let k = 0; k < n; k++)
            if (fieldIds[k] >= 0)
              posOf[fieldIds[k]] = k;
          const smoothed = new Float64Array(n);
          for (let k = 0; k < n; k++)
            smoothed[k] = instance[fields[k]] ?? 0;
          const present = this.presentFn();
          const elapsedMs = opts.elapsedMs ?? (present ?? (() => performance.now()));
          const state = {
            instance,
            fieldIds,
            posOf,
            forwardMs: opts.forwardMs,
            elapsedMs,
            advance: opts.advance,
            smoothMs: opts.smoothMs ?? 50,
            snap: opts.snap ?? 0,
            smoothed,
            out: new Float64Array(n),
            valueOut: new Float64Array(n),
            offset: new Float64Array(n),
            outPrev: new Float64Array(n),
            frameVel: new Float64Array(n),
            lastBaseT: NaN,
            lastApplyTime: -Infinity
          };
          this.simByRef.set(refId, state);
          return () => this.untrackSimulated(refId);
        }
        untrackSimulated(refId) {
          this.simByRef.delete(refId);
        }
        // --- High-level orchestration ----------------------------------------------
        /**
         * Attach prediction to a single schema instance via a declarative config.
         *
         * For collections, prefer {@link attachAll}. For a root-level instance
         * that arrives lazily, wrap this call in
         * `Callbacks.get(room).listen(state, "field", ..., true)`.
         */
        attach(instance, config) {
          const group = this.makeGroup("(attach)", config);
          return this.attachWithPlan(instance, this.planFor(group, instance));
        }
        /** One group per attach()/attachAll(): base plan built eagerly (so config
         *  errors throw at the call site, like before); per-type sub-plans lazy. */
        makeGroup(label, config) {
          return {
            label,
            config,
            basePlan: this.buildGroupPlan(config, label),
            planByCtor: /* @__PURE__ */ new Map()
          };
        }
        /** The plan for one child — the group's base plan unless the child's TYPE
         *  lacks some of the configured fields (those are dropped). Cached per
         *  constructor: homogeneous collections hit one entry. */
        planFor(group, child) {
          const ctor = child.constructor;
          let plan = group.planByCtor.get(ctor);
          if (plan === void 0) {
            plan = this.resolveCtorPlan(group, child);
            group.planByCtor.set(ctor, plan);
          }
          return plan;
        }
        /**
         * Once per (group, constructor): drop fields the child type doesn't declare
         * (they'd subscribe to nothing and, in reckon scratch, read garbage). Mode
         * is the group's — the client's prediction mode is explicit, never inferred
         * from the schema. Returns the base plan when every field is present;
         * otherwise builds a `label:TypeName` sub-plan with its own profile.
         */
        resolveCtorPlan(group, child) {
          const md = metadataOf(child);
          const typeName = child.constructor?.name || "?";
          const config = group.config;
          if (!isReckonAttachConfig(config)) {
            if (md === void 0)
              return group.basePlan;
            const keys = Object.keys(config).filter((k) => config[k] !== void 0);
            if (keys.every((k) => typeof md[k] === "number"))
              return group.basePlan;
            const filtered = {};
            for (const k of keys)
              if (typeof md[k] === "number")
                filtered[k] = config[k];
            return this.buildGroupPlan(filtered, `${group.label}:${typeName}`);
          }
          const rcfg = config;
          let fields = rcfg.fields;
          if (md !== void 0) {
            const filtered = fields.filter((f) => typeof md[f] === "number");
            if (filtered.length !== fields.length)
              fields = filtered;
          }
          if (fields === rcfg.fields)
            return group.basePlan;
          return this.buildGroupPlan({ ...rcfg, fields }, `${group.label}:${typeName}`);
        }
        /**
         * Resolve a group's profiles ONCE. Profiles are allocated via
         * {@link groupProfile} (labeled, never the mutable default #0), so every
         * child of the group shares the group's own profile and the panel can tune
         * it without bleeding into other groups.
         */
        buildGroupPlan(config, label) {
          const fieldProfiles = [];
          if (isReckonAttachConfig(config)) {
            const rcfg = config;
            if (!Array.isArray(rcfg.fields)) {
              throw new Error("Predict.attach(): `fields` must be a numeric-key array.");
            }
            const effectiveMode = rcfg.mode ?? this.defaultMode;
            const step = rcfg.step ?? this.reckonDefaults.step;
            const isReckon = effectiveMode === "reckon";
            if (isReckon && typeof step !== "function") {
              throw new Error("Predict.attach(): reckon mode requires a 'step' function. Either pass `step` in the attach config OR construct the Predict with `Predict.get(room, { mode: 'reckon', step: yourStepFn })` so it can be inherited.");
            }
            const profileIdx = this.groupProfile({ mode: effectiveMode, snap: rcfg.snap, smoothMs: rcfg.smoothMs }, label);
            for (const f of rcfg.fields)
              fieldProfiles.push({ field: f, profileIdx, angle: rcfg.angle });
            return {
              label,
              isReckon,
              reckonFields: isReckon ? rcfg.fields : void 0,
              reckonStep: isReckon ? step : void 0,
              reckonSmoothMs: rcfg.smoothMs ?? this.reckonDefaults.smoothMs,
              reckonSubstep: rcfg.substep ?? this.reckonDefaults.substep,
              reckonSnap: rcfg.snap ?? this.reckonDefaults.snap,
              reckonSnapshot: rcfg.snapshot,
              fieldProfiles
            };
          }
          const smoothing = config;
          for (const key of Object.keys(smoothing)) {
            const value = smoothing[key];
            if (value === void 0)
              continue;
            const o = typeof value === "string" ? { mode: value } : value;
            fieldProfiles.push({ field: key, profileIdx: this.groupProfile(o, label), angle: o.angle });
          }
          return { label, isReckon: false, fieldProfiles };
        }
        /** Attach one child using a pre-resolved {@link GroupPlan}. `forwardMs`
         *  overrides the reckon horizon for THIS instance only (e.g. the spawns
         *  store's per-entity input lead); omitted → snapshot age, as usual. */
        attachToGroup(instance, plan, forwardMs) {
          const offs = [];
          if (plan.isReckon) {
            offs.push(this.trackStepped(instance, {
              fields: plan.reckonFields,
              step: plan.reckonStep,
              smoothMs: plan.reckonSmoothMs,
              substep: plan.reckonSubstep,
              snap: plan.reckonSnap,
              snapshot: plan.reckonSnapshot,
              forwardMs
            }));
          }
          for (const { field, profileIdx, angle } of plan.fieldProfiles) {
            offs.push(this.trackWithProfile(instance, field, profileIdx, !!angle));
          }
          return () => {
            for (const f of offs)
              f();
          };
        }
        attachWithPlan(instance, plan) {
          const refId = refIdOf(instance);
          if (refId === void 0) {
            throw new Error("Predict.attach(): instance has no refId \u2014 attach must run AFTER the decoder delivers the instance (e.g. inside onAdd).");
          }
          this.attachToGroup(instance, plan);
          return () => this.detachByRef(refId);
        }
        /** Detach a previously {@link attach}'d instance. No-op if not attached. */
        detach(instance) {
          const refId = refIdOf(instance);
          if (refId !== void 0)
            this.detachByRef(refId);
        }
        detachByRef(refId) {
          const perRef = this.slotByRef.get(refId);
          if (perRef) {
            for (const field of [...perRef.keys()]) {
              const slotIdx = perRef.get(field);
              if (slotIdx === void 0)
                continue;
              const bound = this.boundBySlot.get(slotIdx);
              if (bound !== void 0) {
                this.freeStash(bound);
                this.boundBySlot.delete(slotIdx);
                this.freeSlots.push(slotIdx);
                perRef.delete(field);
              } else {
                this.untrackSlot(refId, field);
              }
            }
            if (perRef.size === 0)
              this.slotByRef.delete(refId);
          }
          this.simByRef.delete(refId);
        }
        attachAll(...args) {
          const rootForm = typeof args[0] === "string";
          const parent = rootForm ? void 0 : args[0];
          const key = rootForm ? args[0] : args[1];
          const config = rootForm ? args[1] : args[2];
          const group = this.makeGroup(key, config);
          const tracked = /* @__PURE__ */ new Set();
          const onAdd = (child) => {
            this.attachWithPlan(child, this.planFor(group, child));
            tracked.add(child);
          };
          const onRemove = (child) => {
            tracked.delete(child);
            this.detach(child);
          };
          const addOff = rootForm ? this.callbacks.onAdd(key, onAdd) : this.callbacks.onAdd(parent, key, onAdd);
          const removeOff = rootForm ? this.callbacks.onRemove(key, onRemove) : this.callbacks.onRemove(parent, key, onRemove);
          return () => {
            addOff?.();
            removeOff?.();
            for (const child of tracked)
              this.detach(child);
            tracked.clear();
          };
        }
        // --- Per-frame driver ------------------------------------------------------
        /**
         * Call once per render frame — the single per-frame driver for the whole
         * prediction stack. Returns your SEND BUDGET: how many fixed input steps are
         * due this frame — mutate + send exactly that many inputs through your input
         * handle (`for (n) { input.data.x = …; input.send(); }`), and the reconcilers
         * observe + predict each send. Besides pacing, the call reconciles + steps +
         * decays every {@link reconciler}/{@link sim} spawned here, advances
         * smoothing, and prunes every event channel/spawn store.
         *
         * Returns 0 while the fixed step is UNKNOWN: the rate is adopted from the
         * first {@link reconciler}/{@link sim} spawned here, so pre-spawn frames —
         * and passive smoothing-only Predicts — pace nothing. That is the send loop
         * self-gating before the local player exists, not an error; keep calling
         * `tick()` and the budget starts flowing the frame the controller spawns.
         *
         * ORDER WITHIN THE FRAME MATTERS: send the returned steps FIRST, then read
         * render values (`value()`/`pose()`). A read between this call and the frame's
         * sends is one fixed step stale — the interpolation clamps at the latest
         * applied step (never extrapolates), so late frames flat-top and fast objects
         * visibly stutter. The reconciler warns once when it detects that pattern.
         * Game logic that wants the exact predicted state (hit-reg, zone checks)
         * should read `.state`/`.world` instead, which this ordering doesn't affect.
         * In engines that run per-object update callbacks (rather than one frame
         * function), tick AND pump in the earliest registered callback — the frame
         * driver owns input; objects only read. `room.input()` returns the same
         * handle everywhere, so the driver and the entity that predicts through it
         * don't need to share plumbing.
         *
         * `now` defaults to `performance.now()`. When you drive from
         * `requestAnimationFrame`, pass ITS timestamp argument — not `performance.now()`
         * (or `room.clock.now()`) sampled inside the callback: the rAF timestamp is
         * vsync-aligned and evenly spaced, whereas an in-callback reading folds JS
         * scheduling jitter into the frame `dt`, which makes render interpolation advance
         * unevenly (motion looks "not smooth" though it never stutters). Pass it
         * explicitly, too, when ticking multiple Predicts in one frame so they share one
         * frame-time reference.
         */
        tick(now2 = performance.now()) {
          this.renderTime = now2;
          let steps = 0;
          const stepMs = this.fixedStepMs;
          if (stepMs !== void 0 && stepMs > 0) {
            const dt = this.lastFrameNow < 0 ? 0 : now2 - this.lastFrameNow;
            this.stepAcc += dt;
            steps = Math.floor(this.stepAcc / stepMs);
            if (steps > _Predict.MAX_STEPS_PER_FRAME) {
              this.stepAcc = 0;
              steps = _Predict.MAX_STEPS_PER_FRAME;
            } else {
              this.stepAcc -= steps * stepMs;
            }
          }
          this.lastFrameNow = now2;
          const driven = this.driven;
          let live = 0;
          for (let i = 0; i < driven.length; i++) {
            const d = driven[i];
            if (d.dead)
              continue;
            d.tick?.(now2);
            d.prune?.();
            if (live !== i)
              driven[live] = d;
            live++;
          }
          if (live !== driven.length)
            driven.length = live;
          return steps;
        }
        // --- Event channels --------------------------------------------------------
        /**
         * Declare a typed optimistic-event CHANNEL — one logical event type
         * (a goal, a kill, a pickup) owned end-to-end: predicted from the sim
         * (`ctx.predict(channel, payload)` inside a reconciler `step`, replay-safe
         * by construction) or from UI (`channel.predict(payload)`), optimistic
         * feedback via `onPredict`, and settlement against the server:
         * `channel.confirm()` on the authoritative signal, or auto-reject once
         * the server has processed past the prediction without confirming (see
         * the channel header's SETTLEMENT notes).
         *
         * The channel OBJECT is the identity — no string key; call sites hold the
         * binding. Auto-driven by this Predict's {@link tick} — no manual
         * `prune()`.
         *
         *     const goals = predict.defineEvent<Team>({
         *         onPredict: (team) => { celebrate(team); hidePuck(); },
         *         onReject:  ()     => showPuck(),
         *     });
         *     // in the reconciler step:      if (crossed) ctx.predict(goals, team);
         *     // on the server's broadcast:   room.onMessage("score", () => goals.confirm());
         *
         * When the authoritative signal is a STATE change rather than a broadcast,
         * declare it with `confirmOn` and skip the hand-wired listener entirely —
         * the Predict subscribes it for you and tears it down with the channel:
         *
         *     const breaks = predict.defineEvent<string>({
         *         label: "break",
         *         // when a crate's `alive` flips false, confirm the entry keyed
         *         // by that crate's collection key
         *         confirmOn: { collection: "crates", field: "alive", equals: false },
         *     });
         *
         * Also `{ collection, event: "add" | "remove" }` when membership itself is
         * the signal (`add` settles keyless, optionally gated by `mine`). The
         * field/remove forms require channel entry keys (the `uniqueBy` output) to
         * BE collection keys; root-level collections only — mismatched schemes
         * confirm manually (see the `confirmOn` module header).
         */
        defineEvent(opts) {
          const { confirmOn, ...channelOpts } = opts;
          const channel = new PredictedEventChannel(channelOpts, this.clock ?? null);
          if (confirmOn !== void 0) {
            if (confirmOn.mine !== void 0 && typeof this.sessionSource.sessionId !== "string") {
              throw new Error(`Predict.defineEvent: confirmOn.mine ("${confirmOn.mine}") requires a Predict built from a Room (it compares against room.sessionId); confirm manually instead.`);
            }
            channel._addTeardown(wireConfirmOn(this.callbacks, channel, confirmOn, () => this.sessionSource.sessionId));
          }
          this.driven.push(channel);
          return channel;
        }
        /**
         * Spawn a {@link PredictedSpawns} store for a collection of optimistically-
         * spawned entities (bullets, grenades, dropped items) at `state[key]`.
         *
         * Predicted locals (added via the store's `spawn(...)`) render instantly;
         * when the authoritative entity arrives in the collection it's correlated
         * to the matching prediction and the two collapse onto one logical entry
         * with a stable `id`. Wires the collection's `onAdd`/`onRemove` and is
         * auto-ticked + pruned by this Predict's {@link tick} — no separate drive.
         *
         * With `fields`, the store also owns the collection's **motion** (no
         * separate `attachAll` needed): confirmed entities are dead-reckoned with
         * the same `step` that advances pending locals, and `store.value(entry,
         * field)` is one read path across the whole life of the entity. Foreign
         * entities reckon to server-present; with `spawnTime`, owned ones reckon
         * to server-present *plus the measured input lead*, so the authoritative
         * entity continues the prediction's flight on the shooter's timeline —
         * no snap-back at the handoff, and the rendered trajectory is the one a
         * favor-the-shooter lag-comp hit test actually judges.
         *
         * The server element type `S` is inferred from `key`; the predicted-local
         * shape defaults to `Partial<S>`, so `spawn()` is type-checked against the
         * server fields with no annotations. To carry client-only fields, annotate
         * a callback param (e.g. `step: (b: { x: number; speed: number }, dt) => …`)
         * and `L` is inferred from it. An optional `data` factory gives each entry
         * an auto-cleaned render-scratch slot (`entry.data: D`), inferred from its
         * return.
         *
         * ```ts
         * const rockets = predict.spawns("rockets", {
         *   owned:     r => r.owner === room.sessionId,      // r: Rocket
         *   spawnTime: r => r.bornMs,                        // exact per-shot lead
         *   step:      stepRocket,                           // shared client/server sim
         *   fields:    ["x", "z"],                           // reckon confirmed entities
         * });
         * // on the predicted fire (live input step):
         * rockets.spawn({ x, z, heading });
         * // render — one path, handoff-invisible, keyed on the stable entry id:
         * for (const e of rockets.entries()) {
         *   draw(e.id, rockets.value(e, "x"), rockets.value(e, "z"));
         * }
         * ```
         */
        spawns(key, opts = {}) {
          const store = new PredictedSpawns(opts, this.clock ?? null);
          const fields = opts.fields;
          const step = opts.step;
          const group = fields !== void 0 && step !== void 0 ? this.makeGroup(String(key), {
            mode: "reckon",
            fields,
            step,
            smoothMs: opts.smoothMs ?? 0,
            substep: opts.substep
          }) : void 0;
          const untrack = group !== void 0 ? /* @__PURE__ */ new Map() : void 0;
          const clock = this.clock;
          store.attach((onAdd, onRemove) => {
            const addOff = this.callbacks.onAdd(key, (server, k) => {
              onAdd(server, k);
              if (group === void 0 || untrack.has(server))
                return;
              const lead = store.entryFor(server)?.leadMs ?? 0;
              const forwardMs = clock ? () => {
                const stamp = clock.lastServerTime();
                const age = stamp > 0 ? Math.max(0, clock.serverNow() - stamp) : 0;
                return Math.max(0, age + lead);
              } : () => Math.max(0, lead);
              untrack.set(server, this.attachToGroup(server, this.planFor(group, server), forwardMs));
            });
            const removeOff = this.callbacks.onRemove(key, (server, k) => {
              untrack?.get(server)?.();
              untrack?.delete(server);
              onRemove(server, k);
            });
            return () => {
              addOff?.();
              removeOff?.();
              if (untrack !== void 0) {
                for (const off of untrack.values())
                  off();
                untrack.clear();
              }
            };
          });
          if (group !== void 0) {
            store.bindReader((server, field) => this.value(server, field));
          }
          this.driven.push(store);
          return store;
        }
        /**
         * The canonical interpolation `delay` (the default profile's `delay`, from
         * `Predict.get(room, { delay })` / {@link setDefaults}). Lag compensation's
         * `renderDelay` is bound to this by {@link reconciler}/{@link sim} so the
         * interp buffer the remotes render at and the server's rewind instant are
         * derived from ONE number — they can't drift out of sync.
         */
        canonicalDelay() {
          return this.profileBuf[DEFAULTS_PROFILE * PROFILE_STRIDE + P_DELAY];
        }
        /**
         * Bind lag-comp's `renderDelay` on the input handle to this Predict's lerp
         * `delay` (the impl's `bindRenderDelay`) so the remote interp
         * buffer and the server's rewind instant stay one value — no "keep the two
         * delays equal" footgun. `instanceof`-narrowed (not cast), so a non-impl
         * input (a test mock) is a no-op; an explicit `room.input({ renderDelay })`
         * still wins inside `bindRenderDelay`.
         */
        bindInputRenderDelay(input) {
          if (input instanceof InputHandleImpl) {
            input.bindRenderDelay(() => this.canonicalDelay());
          }
        }
        /**
         * Spawn a {@link Reconciler} for a locally-controlled entity — server-
         * reconciled rollback (predict your inputs immediately, rewind to the server's
         * authoritative state + replay unacked inputs, smoothly correcting
         * mispredictions). The active counterpart to this Predict's passive modes: use
         * `reconciler()` for the entity you control, lerp/reckon for the rest.
         *
         * A pure OBSERVER of `opts.input` (`room.input(...)`): you mutate + send through
         * the handle (`input.data.x = …; input.send()`) and the reconciler steps each
         * send + reads the server ack (`input.lastProcessed`) off it — the channel you
         * send on is the channel that knows what's acked. `predict.tick(now)` returns
         * how many fixed input steps are due this frame.
         *
         * Auto-ticked by this Predict's {@link tick} each frame (reconcile + smooth-
         * correction decay) — no separate `tick()` call to forget.
         *
         * `opts.fields` defaults to every scalar field of `instance`'s schema — see
         * {@link Reconciler} for the derivation and when to subset explicitly.
         */
        reconciler(instance, opts) {
          const recon = new Reconciler(instance, { ...opts, clock: opts.clock ?? this.clock });
          this.adoptFixedStep(recon.stepMs);
          this.bindInputRenderDelay(opts.input);
          this.installBoundOverlay(recon);
          this.driven.push(recon);
          return recon;
        }
        /**
         * Spawn a {@link SimReconciler} for the entity (or entities) your inputs
         * control — server-reconciled rollback (predict immediately, rewind to the
         * server's authoritative state + replay unacked inputs, smoothly correcting
         * mispredictions) — when their truth isn't a single flat scalar `fields` list:
         * composite scalar state across several schema instances (a paddle + the puck
         * it strikes, reconciled together), or an opaque physics-engine handle. Your
         * `world` owns the state via `step` / `adopt` / `pose` callbacks; the controller
         * runs the rollback loop and passes the world handle to each.
         *
         * Like {@link reconciler}, it OBSERVES `opts.input` (you mutate + send through
         * the handle; `predict.tick(now)` returns the fixed-step count) and is
         * auto-ticked by this Predict's {@link tick} each frame (reconcile + decay).
         */
        sim(opts) {
          const ctl = new SimReconciler({
            ...opts,
            clock: opts.clock ?? this.clock
          });
          this.adoptFixedStep(ctl.stepMs);
          this.bindInputRenderDelay(opts.input);
          this.installBoundOverlay(ctl);
          this.driven.push(ctl);
          return ctl;
        }
        /**
         * Adopt a spawned reconciler's fixed step as this Predict's room-wide pacing
         * rate (the first one wins — the server has a single tick rate). Warns if a
         * later reconciler advertises a different step, since one accumulator can't
         * pace two rates.
         */
        adoptFixedStep(stepMs) {
          if (this.fixedStepMs === void 0) {
            this.fixedStepMs = stepMs;
            this.stepAcc = 0;
            this.lastFrameNow = -1;
            return;
          }
          if (Math.abs(this.fixedStepMs - stepMs) > 1e-6) {
            console.warn(`@colyseus/sdk Predict: a reconciler's fixed step (${stepMs}ms) differs from this Predict's (${this.fixedStepMs}ms). tick() paces one rate for the whole room; use a separate Predict per rate.`);
          }
        }
        // --- Reads -----------------------------------------------------------------
        /**
         * Smoothed/predicted RENDER value for a numeric field — the one read idiom:
         * passively-smoothed entities (lerp/reckon/…) and instances bound by a
         * live `reconciler()`/`sim()` controller all resolve here (the controller
         * overlays the slot while it lives; dispose restores the passive slot or
         * the raw fallback). Falls through to raw `instance[field]` if the field
         * isn't being tracked — so the read is valid across the entity's whole
         * lifecycle. For game logic on a controlled entity read the controller's
         * `.state`/`.world` instead (exact, no smoothing offset).
         */
        value(instance, field) {
          const refId = refIdOf(instance);
          const slotIdx = refId === void 0 ? void 0 : this.slotByRef.get(refId)?.get(field);
          if (slotIdx === void 0)
            return instance[field];
          const profileIdx = this.slotBuf[slotIdx * SLOT_STRIDE + SLOT_PROFILE] | 0;
          return this.profileComputers[profileIdx](slotIdx);
        }
        /**
         * RAW reckoned value at an ARBITRARY server-time instant `time`
         * (server-clock ms) — the reckoned position WITHOUT the decaying
         * smooth-correction offset that {@link value} adds for rendering.
         *
         * Use this for GAME LOGIC (collision / hit tests), and {@link value} for
         * RENDERING. The offset exists only to hide snapshot-rebase pops on screen;
         * feeding it into a hit test makes the client judge an overlap against a
         * position a few cm off the physical prediction, which flips knife-edge
         * stomp/hit calls vs the server (the server reads the exact timeline, no
         * offset). Controller-bound fields' exact predicted state lives on the
         * controller (`me.state` / `me.world`), not behind this read.
         *
         * For client-side collision/hit prediction, sample remote entities at the
         * input's `ctx.reckonTime` (the instant the server rewinds to) so the client's
         * hit call matches the server's lag-comp read BY CONSTRUCTION — on the live
         * step AND deterministically on rollback replay (same `time` per seq). For
         * logic reads at the present instant outside a step, pass
         * `room.clock.serverNow()`.
         *
         * Perf: the render read's per-frame reckon is cached; `valueAt` re-runs the
         * forward projection on EVERY call. Hot per-frame consumers should batch
         * with {@link readAt} — one projection per instance instead of one per field.
         *
         * Reckons FORWARD from the latest server snapshot to `time`: integrates the
         * tracked `step` from `lastServerTime()` to `time`, evaluating time-sampled
         * formulas (sinusoids, cooldown snaps) at `time`. The SDK keeps no per-entity
         * history, so `time ≤ lastServerTime()` CLAMPS to the snapshot (reckoning
         * into the past is the server rewind buffer's job — a non-reckonable discrete
         * motion you replay backward must be reconstructed from its own schedule). On
         * the live step `time = reckonTime ≈ serverNow() > lastServerTime()`, so it's
         * exact. Non-reckon / untracked fields ignore `time` and return {@link value}.
         */
        valueAt(instance, field, time) {
          const refId = refIdOf(instance);
          const slotIdx = refId === void 0 ? void 0 : this.slotByRef.get(refId)?.get(field);
          if (slotIdx === void 0)
            return instance[field];
          const i = slotIdx * SLOT_STRIDE;
          const profileIdx = this.slotBuf[i + SLOT_PROFILE] | 0;
          if (this.profileComputers[profileIdx] !== this.computeReckon) {
            return this.profileComputers[profileIdx](slotIdx);
          }
          const sim = this.simByRef.get(this.slotBuf[i + SLOT_REF]);
          if (sim !== void 0) {
            const fieldId = this.slotBuf[i + SLOT_FIELD] | 0;
            const pos = fieldId < sim.posOf.length ? sim.posOf[fieldId] : -1;
            if (pos >= 0) {
              const base = this.clock?.lastServerTime?.() ?? NaN;
              const fwd = Number.isNaN(base) ? 0 : Math.max(0, time - base);
              sim.advance(sim.instance, fwd, sim.valueOut, time);
              return sim.valueOut[pos];
            }
          }
          return this.slotBuf[i + SLOT_V1];
        }
        /**
         * Batch {@link value} reads — the render value of each listed field written
         * into one object. The `fields` YOU list define the result's shape
         * (`Record<field, number>`). Pass `out` to fill (and return) a reused
         * scratch instead of allocating — its properties beyond `fields` are left
         * untouched, so a scratch can carry extra context (an `alive` flag, say).
         * Mirrors the server's `seen.read` — the same batch-read concept on both
         * sides of the wire.
         *
         * Hot-path guidance (per-frame loops): hoist `fields` as a module-level
         * const and reuse the scratch — a fresh array or object literal per frame
         * allocates. The batch resolves the instance's ref once for the whole
         * group, then reads each field through the same computers as {@link value}.
         */
        read(instance, fields, out) {
          const o = out ?? {};
          const refId = refIdOf(instance);
          const fieldMap = refId === void 0 ? void 0 : this.slotByRef.get(refId);
          for (let i = 0; i < fields.length; i++) {
            const field = fields[i];
            const slotIdx = fieldMap?.get(field);
            o[field] = slotIdx === void 0 ? instance[field] : this.profileComputers[this.slotBuf[slotIdx * SLOT_STRIDE + SLOT_PROFILE] | 0](slotIdx);
          }
          return o;
        }
        /**
         * Batch {@link valueAt} reads — every listed field sampled at the same
         * server-time instant `time`, with {@link read}'s scratch contract.
         *
         * For client-side hit prediction, sample a remote's pose at the input's
         * `ctx.reckonTime` in one call: the batch runs the forward reckon
         * integration ONCE per instance instead of once per field, so a
         * four-field pose read costs one `step` walk, not four. Non-reckon and
         * untracked fields ignore `time`, exactly like {@link valueAt}.
         */
        readAt(instance, fields, time, out) {
          const o = out ?? {};
          const refId = refIdOf(instance);
          const fieldMap = refId === void 0 ? void 0 : this.slotByRef.get(refId);
          let sim;
          let advanced = false;
          for (let i = 0; i < fields.length; i++) {
            const field = fields[i];
            const slotIdx = fieldMap?.get(field);
            if (slotIdx === void 0) {
              o[field] = instance[field];
              continue;
            }
            const s = slotIdx * SLOT_STRIDE;
            const profileIdx = this.slotBuf[s + SLOT_PROFILE] | 0;
            if (this.profileComputers[profileIdx] !== this.computeReckon) {
              o[field] = this.profileComputers[profileIdx](slotIdx);
              continue;
            }
            if (!advanced) {
              advanced = true;
              sim = this.simByRef.get(this.slotBuf[s + SLOT_REF]);
              if (sim !== void 0) {
                const base = this.clock?.lastServerTime?.() ?? NaN;
                const fwd = Number.isNaN(base) ? 0 : Math.max(0, time - base);
                sim.advance(sim.instance, fwd, sim.valueOut, time);
              }
            }
            if (sim !== void 0) {
              const fieldId = this.slotBuf[s + SLOT_FIELD] | 0;
              const pos = fieldId < sim.posOf.length ? sim.posOf[fieldId] : -1;
              if (pos >= 0) {
                o[field] = sim.valueOut[pos];
                continue;
              }
            }
            o[field] = this.slotBuf[s + SLOT_V1];
          }
          return o;
        }
        /** Steps 1–3 of {@link computeLerp} — the undamped interpolant. */
        computeLerpRaw(slotIdx) {
          const buf = this.slotBuf;
          const i = slotIdx * SLOT_STRIDE;
          const pBuf = this.profileBuf;
          const pBase = (buf[i + SLOT_PROFILE] | 0) * PROFILE_STRIDE;
          const now2 = this.renderTime;
          const count = buf[i + SLOT_RING_COUNT] | 0;
          if (count === 0)
            return buf[i + SLOT_V1];
          const head = buf[i + SLOT_RING_HEAD] | 0;
          const ringBase = i + SLOT_RING_BASE;
          const start = (head - count + RING_CAP) % RING_CAP;
          const newestPhys = (start + count - 1) % RING_CAP;
          const newestOff = ringBase + newestPhys * 2;
          if (count === 1)
            return buf[newestOff + 1];
          const delay = pBuf[pBase + P_DELAY];
          const target2 = this.clock && this.clock.lastServerTime() > 0 ? this.clock.serverNow() - delay - this.clock.smoothedRtt() / 2 : now2 - delay;
          const oldestOff = ringBase + start * 2;
          if (target2 <= buf[oldestOff])
            return buf[oldestOff + 1];
          if (target2 >= buf[newestOff])
            return buf[newestOff + 1];
          let k = count - 2;
          let phys = (start + k) % RING_CAP;
          while (k > 0) {
            const tk = buf[ringBase + phys * 2];
            if (tk <= target2)
              break;
            k--;
            phys = phys === 0 ? RING_CAP - 1 : phys - 1;
          }
          const aOff = ringBase + phys * 2;
          const bPhys = phys + 1 >= RING_CAP ? 0 : phys + 1;
          const bOff = ringBase + bPhys * 2;
          const tA = buf[aOff], tB = buf[bOff];
          const span = tB - tA;
          if (span <= 0)
            return buf[bOff + 1];
          const u = (target2 - tA) / span;
          const vA = buf[aOff + 1], vB = buf[bOff + 1];
          return vA + (vB - vA) * u;
        }
        // --- Internal smoothing math -----------------------------------------------
        /** `pos` indexes the SoA buffers (`sim.smoothed` / `sim.out`).
         *
         * Predict + OFFSET-DECAY smoothing (not an EMA chase): the display is
         * `out + offset`. Between snapshots the forward sim is continuous, so the
         * display moves at the target's full velocity — STEADY-STATE EXACT, no
         * systematic lag on a moving entity (an EMA chasing a mover lags it by
         * ~v × smoothMs forever — enough to flip knife-edge hit calls vs the
         * server, which always reads the exact timeline). When a new SNAPSHOT
         * rebases the sim and the trajectory jumps (a real misprediction), the
         * discontinuity is captured into `offset` and decays out — the pop-hiding
         * the smoothing exists for. Same construction as the Reconciler's
         * error-decay for the local player.
         *
         * Without a clock (`lastBaseT` stays NaN — rebase undetectable), falls
         * back to the EMA chase. */
        applySimulation(sim, pos) {
          const now2 = this.renderTime;
          if (sim.lastApplyTime !== now2) {
            const out = sim.out;
            const sm = sim.smoothed;
            const off = sim.offset;
            const n = sm.length;
            const baseT = this.clock?.lastServerTime?.() ?? NaN;
            sim.advance(sim.instance, sim.forwardMs(), out, sim.elapsedMs());
            const first = sim.lastApplyTime === -Infinity;
            if (first || sim.smoothMs <= 0) {
              for (let k = 0; k < n; k++) {
                off[k] = 0;
                sm[k] = out[k];
              }
            } else if (!Number.isNaN(baseT)) {
              const dtMs = Math.max(0, Math.min(now2 - sim.lastApplyTime, 100));
              if (baseT !== sim.lastBaseT && !Number.isNaN(sim.lastBaseT)) {
                const snap = sim.snap;
                const vel = sim.frameVel;
                for (let k = 0; k < n; k++) {
                  const d = sm[k] + vel[k] * dtMs - out[k];
                  off[k] = snap > 0 && Math.abs(d) > snap ? 0 : d;
                }
              } else if (dtMs > 0) {
                const outPrev2 = sim.outPrev, vel = sim.frameVel;
                for (let k = 0; k < n; k++)
                  vel[k] = (out[k] - outPrev2[k]) / dtMs;
              }
              const decay = Math.exp(-dtMs / sim.smoothMs);
              for (let k = 0; k < n; k++) {
                off[k] *= decay;
                sm[k] = out[k] + off[k];
              }
            } else {
              const dtMs = Math.max(0, Math.min(now2 - sim.lastApplyTime, 100));
              const kk = 1 - Math.exp(-dtMs / sim.smoothMs);
              for (let k = 0; k < n; k++)
                sm[k] += (out[k] - sm[k]) * kk;
            }
            const outPrev = sim.outPrev;
            for (let k = 0; k < n; k++)
              outPrev[k] = out[k];
            sim.lastBaseT = baseT;
            sim.lastApplyTime = now2;
          }
          return sim.smoothed[pos];
        }
      };
      /** Spiral-of-death guard: cap fixed steps emitted per frame (after a hitch,
       *  drop the backlog rather than chase it). */
      __publicField(_Predict, "MAX_STEPS_PER_FRAME", 5);
      Predict = _Predict;
    }
  });

  // node_modules/@colyseus/sdk/build/index.mjs
  var build_exports2 = {};
  __export(build_exports2, {
    AbortError: () => AbortError,
    Auth: () => Auth,
    Callbacks: () => Callbacks,
    Client: () => Client,
    CloseCode: () => CloseCode,
    ColyseusSDK: () => ColyseusSDK,
    ErrorCode: () => ErrorCode,
    MatchMakeError: () => MatchMakeError,
    Predict: () => Predict,
    PredictedSpawns: () => PredictedSpawns,
    Protocol: () => Protocol,
    Reconciler: () => Reconciler,
    Room: () => Room,
    SchemaSerializer: () => SchemaSerializer,
    ServerError: () => ServerError,
    SimReconciler: () => SimReconciler,
    getStateCallbacks: () => getStateCallbacks,
    registerSerializer: () => registerSerializer
  });
  var init_build3 = __esm({
    "node_modules/@colyseus/sdk/build/index.mjs"() {
      init_legacy();
      init_Client();
      init_Room();
      init_Auth();
      init_Errors();
      init_build();
      init_SchemaSerializer();
      init_SchemaSerializer();
      init_NoneSerializer();
      init_Serializer();
      init_build2();
      init_Predictor();
      init_reconciler();
      init_simReconciler();
      init_predictedSpawns();
      registerSerializer("schema", SchemaSerializer);
      registerSerializer("none", NoneSerializer);
    }
  });

  // shared/schemas.js
  var require_schemas = __commonJS({
    "shared/schemas.js"(exports, module) {
      var { schema: schema2, t: t2 } = (init_build2(), __toCommonJS(build_exports));
      var BTN_JUMP2 = 1 << 0;
      var BTN_SPRINT2 = 1 << 1;
      var BTN_CROUCH2 = 1 << 2;
      var BTN_ADS2 = 1 << 3;
      var BTN_SHOOT2 = 1 << 4;
      var BTN_RELOAD2 = 1 << 5;
      var BTN_GRAPPLE2 = 1 << 6;
      var AXE_HELD2 = 0;
      var AXE_FLYING2 = 1;
      var AXE_STUCK2 = 2;
      var AXE_RETURNING2 = 3;
      var PREDICTED_PLAYER_FIELDS2 = [
        "x",
        "y",
        "z",
        "vx",
        "vy",
        "vz",
        "yaw",
        "pitch",
        "crouch",
        "grounded",
        "grappling",
        "gx",
        "gy",
        "gz",
        "prevButtons"
      ];
      var MoveInput2 = schema2(
        {
          moveX: t2.float32().default(0),
          moveZ: t2.float32().default(0),
          yaw: t2.float32().default(0),
          pitch: t2.float32().default(0),
          buttons: t2.uint8().default(0),
          wpn: t2.uint8().default(0)
        },
        "MoveInput"
      );
      var PlayerState = schema2(
        {
          // Identité & connexion
          name: t2.string().default("Joueur"),
          device: t2.string().default("pc"),
          connected: t2.boolean().default(true),
          // Cinématique prédite & réconciliée
          x: t2.float32().default(0),
          y: t2.float32().default(0),
          z: t2.float32().default(42),
          vx: t2.float32().default(0),
          vy: t2.float32().default(0),
          vz: t2.float32().default(0),
          yaw: t2.float32().default(0),
          pitch: t2.float32().default(0),
          crouch: t2.boolean().default(false),
          grounded: t2.boolean().default(true),
          grappling: t2.boolean().default(false),
          gx: t2.float32().default(0),
          gy: t2.float32().default(0),
          gz: t2.float32().default(0),
          prevButtons: t2.uint8().default(0),
          // Combat autoritaire
          wpn: t2.uint8().default(0),
          hp: t2.uint16().default(100),
          maxHp: t2.uint16().default(100),
          armor: t2.uint16().default(50),
          maxArmor: t2.uint16().default(100),
          alive: t2.boolean().default(true),
          reloading: t2.boolean().default(false),
          charging: t2.boolean().default(false),
          axeState: t2.uint8().default(0),
          mag: t2.uint16().default(20),
          reserve: t2.uint16().default(160),
          kills: t2.uint16().default(0),
          deaths: t2.uint16().default(0),
          score: t2.uint32().default(0),
          ping: t2.uint16().default(0)
        },
        "PlayerState"
      );
      var ThrownAxeState = schema2(
        {
          ownerId: t2.string().default(""),
          x: t2.float32().default(0),
          y: t2.float32().default(0),
          z: t2.float32().default(0),
          yaw: t2.float32().default(0),
          pitchRot: t2.float32().default(0),
          state: t2.uint8().default(0)
        },
        "ThrownAxeState"
      );
      var GameRoomState2 = schema2(
        {
          code: t2.string().default(""),
          roomName: t2.string().default("Valsourd"),
          hostId: t2.string().default(""),
          phase: t2.string().default("lobby"),
          // "lobby" | "playing"
          pvp: t2.boolean().default(true),
          round: t2.uint16().default(1),
          roundTimeLeft: t2.uint16().default(60),
          tickRate: t2.uint8().default(50),
          patchRateHz: t2.uint8().default(25),
          serverSimUs: t2.uint16().default(0),
          players: t2.map(PlayerState),
          axes: t2.map(ThrownAxeState)
        },
        "GameRoomState"
      );
      module.exports = {
        BTN_JUMP: BTN_JUMP2,
        BTN_SPRINT: BTN_SPRINT2,
        BTN_CROUCH: BTN_CROUCH2,
        BTN_ADS: BTN_ADS2,
        BTN_SHOOT: BTN_SHOOT2,
        BTN_RELOAD: BTN_RELOAD2,
        BTN_GRAPPLE: BTN_GRAPPLE2,
        AXE_HELD: AXE_HELD2,
        AXE_FLYING: AXE_FLYING2,
        AXE_STUCK: AXE_STUCK2,
        AXE_RETURNING: AXE_RETURNING2,
        PREDICTED_PLAYER_FIELDS: PREDICTED_PLAYER_FIELDS2,
        MoveInput: MoveInput2,
        PlayerState,
        ThrownAxeState,
        GameRoomState: GameRoomState2
      };
    }
  });

  // shared/weapons.js
  var require_weapons = __commonJS({
    "shared/weapons.js"(exports, module) {
      var WEAPONS2 = [
        {
          index: 0,
          id: "raygun",
          name: "Ray Gun",
          mode: "charge",
          dmg: 28,
          hs: 1.8,
          legMult: 0.85,
          rpm: 240,
          pellets: 1,
          mag: 20,
          reserve: 160,
          reload: 2,
          range: 170,
          spreadHip: 7e-3,
          spreadAds: 1e-3,
          chargeMax: 1.6,
          laserExtraCd: 0.28
        },
        {
          index: 1,
          id: "telemetry",
          name: "Grappin",
          mode: "grapple",
          dmg: 18,
          hs: 1.4,
          legMult: 0.85,
          rpm: 120,
          pellets: 1,
          mag: 1,
          reserve: 1,
          reload: 0.4,
          range: 68,
          spreadHip: 0,
          spreadAds: 0
        },
        {
          index: 2,
          id: "cadslop",
          name: "Cad Slop",
          mode: "semi",
          dmg: 45,
          hs: 1.9,
          legMult: 0.85,
          rpm: 145,
          pellets: 1,
          mag: 10,
          reserve: 80,
          reload: 2.35,
          range: 185,
          spreadHip: 0.012,
          spreadAds: 2e-3
        },
        {
          index: 3,
          id: "axe",
          name: "Hache Viking",
          mode: "axe",
          dmg: 40,
          hs: 1.8,
          legMult: 0.85,
          rpm: 110,
          pellets: 1,
          mag: 1,
          reserve: 1,
          reload: 0.6,
          range: 4.6,
          spreadHip: 0,
          spreadAds: 0,
          slashDmg: 55,
          slashHsMult: 1.5,
          slashCd: 0.55,
          throwDmg: 85,
          recallDmg: 65,
          throwHsMult: 1.6,
          throwCd: 1.8,
          throwSpeed: 34,
          throwLift: 1.4,
          throwGravity: 11.5,
          recallSpeed: 36
        }
      ];
      function getWeaponByIndex2(idx) {
        const n = Number(idx) | 0;
        return WEAPONS2[(n % WEAPONS2.length + WEAPONS2.length) % WEAPONS2.length];
      }
      module.exports = {
        WEAPONS: WEAPONS2,
        getWeaponByIndex: getWeaponByIndex2
      };
    }
  });

  // shared/worldData.js
  var require_worldData = __commonJS({
    "shared/worldData.js"(exports, module) {
      var VALSOURD_SPAWN = { "x": 0, "z": 42, "ry": 0 };
      var VALSOURD_SPAWN_POINTS = [
        {
          "x": 0,
          "z": 42,
          "ry": 0
        },
        {
          "x": 0,
          "z": 26,
          "ry": 0
        },
        {
          "x": -3.5,
          "z": 12,
          "ry": 0
        },
        {
          "x": 3.8,
          "z": -2,
          "ry": 3.1416
        },
        {
          "x": -3.2,
          "z": -18,
          "ry": 3.1416
        },
        {
          "x": 2.5,
          "z": -26,
          "ry": 3.1416
        },
        {
          "x": -5.5,
          "z": 31,
          "ry": -0.4
        },
        {
          "x": 5.5,
          "z": 18,
          "ry": 0.4
        }
      ];
      var VALSOURD_COLLIDERS = [{ "idx": 0, "x": -12.5, "z": 11, "y0": 0, "y1": 5.6, "hw": 3.5, "hd": 3.5, "s": 1, "c": 0, "R": 4.9497 }, { "idx": 1, "x": -12.5, "z": 34, "y0": 0, "y1": 5.2, "hw": 4, "hd": 3.5, "s": 1, "c": 0, "R": 5.3151 }, { "idx": 2, "x": -8.55, "z": 31.3, "y0": 0, "y1": 0.5, "hw": 0.85, "hd": 0.225, "s": 1, "c": 0, "R": 0.8793 }, { "idx": 3, "x": 13, "z": 33, "y0": 0, "y1": 5.8, "hw": 4, "hd": 3.5, "s": -1, "c": 0, "R": 5.3151 }, { "idx": 4, "x": 9.05, "z": 35.7, "y0": 0, "y1": 0.5, "hw": 0.85, "hd": 0.225, "s": -1, "c": 0, "R": 0.8793 }, { "idx": 5, "x": 13.5, "z": 8, "y0": 0, "y1": 5.4, "hw": 3.5, "hd": 3.5, "s": -1, "c": 0, "R": 4.9497 }, { "idx": 6, "x": -13, "z": -21, "y0": 0, "y1": 5.4, "hw": 4, "hd": 3.5, "s": 1, "c": 0, "R": 5.3151 }, { "idx": 7, "x": -12.5, "z": -33, "y0": 0, "y1": 5, "hw": 3.5, "hd": 3.5, "s": 1, "c": 0, "R": 4.9497 }, { "idx": 8, "x": 13, "z": -37, "y0": 0, "y1": 5.6, "hw": 3.5, "hd": 3.5, "s": -1, "c": 0, "R": 4.9497 }, { "idx": 9, "x": -21, "z": 22, "y0": 0, "y1": 5, "hw": 3.5, "hd": 3.5, "s": 1, "c": 0, "R": 4.9497 }, { "idx": 10, "x": 21, "z": -16, "y0": 0, "y1": 5, "hw": 3.5, "hd": 3.5, "s": -1, "c": 0, "R": 4.9497 }, { "idx": 11, "x": -21.5, "z": -12, "y0": 0, "y1": 6, "hw": 3.5, "hd": 3.5, "s": 1, "c": 0, "R": 4.9497 }, { "idx": 12, "x": 22, "z": 28, "y0": 0, "y1": 6, "hw": 3.5, "hd": 3.5, "s": -1, "c": 0, "R": 4.9497 }, { "idx": 13, "x": 18.05, "z": 30.2, "y0": 0, "y1": 0.5, "hw": 0.85, "hd": 0.225, "s": -1, "c": 0, "R": 0.8793 }, { "idx": 14, "x": -6.5, "z": -14.5, "y0": 0, "y1": 4.6, "hw": 2.5, "hd": 2.5, "s": 0.4794, "c": 0.8776, "R": 3.5355 }, { "idx": 15, "x": 21.5, "z": 14, "y0": 0, "y1": 6.4, "hw": 3.5, "hd": 3.5, "s": -1, "c": 0, "R": 4.9497 }, { "idx": 16, "x": 17.55, "z": 16.2, "y0": 0, "y1": 0.5, "hw": 0.85, "hd": 0.225, "s": -1, "c": 0, "R": 0.8793 }, { "idx": 17, "x": -12.5, "z": 26.38, "y0": 0, "y1": 3.2, "hw": 0.12, "hd": 3.5, "s": 1, "c": 0, "R": 3.5021 }, { "idx": 18, "x": -12.5, "z": 18.62, "y0": 0, "y1": 3.2, "hw": 0.12, "hd": 3.5, "s": 1, "c": 0, "R": 3.5021 }, { "idx": 19, "x": -15.88, "z": 22.5, "y0": 0, "y1": 3.2, "hw": 3.76, "hd": 0.12, "s": 1, "c": 0, "R": 3.7619 }, { "idx": 20, "x": -9.12, "z": 24.95, "y0": 0, "y1": 3.2, "hw": 1.55, "hd": 0.12, "s": 1, "c": 0, "R": 1.5546 }, { "idx": 21, "x": -9.12, "z": 20.05, "y0": 0, "y1": 3.2, "hw": 1.55, "hd": 0.12, "s": 1, "c": 0, "R": 1.5546 }, { "idx": 22, "x": -10.6, "z": 25.4, "y0": 0, "y1": 1.5, "hw": 0.85, "hd": 0.85, "s": 1, "c": 0, "R": 1.2021 }, { "idx": 23, "x": -12.9, "z": 22.5, "y0": 0, "y1": 0.95, "hw": 2, "hd": 0.35, "s": 1, "c": 0, "R": 2.0304 }, { "idx": 24, "x": -15.5, "z": 25.1, "y0": 0, "y1": 2, "hw": 1, "hd": 0.18, "s": 1, "c": 0, "R": 1.0161 }, { "idx": 25, "x": -15.5, "z": 20.9, "y0": 0, "y1": 2, "hw": 1.3, "hd": 0.18, "s": 1, "c": 0, "R": 1.3124 }, { "idx": 26, "x": -10.7, "z": 19.3, "y0": 0, "y1": 0.9, "r": 0.36 }, { "idx": 27, "x": 13.5, "z": 16.12, "y0": 0, "y1": 3.6, "hw": 0.12, "hd": 4, "s": -1, "c": 0, "R": 4.0018 }, { "idx": 28, "x": 13.5, "z": 24.88, "y0": 0, "y1": 3.6, "hw": 0.12, "hd": 4, "s": -1, "c": 0, "R": 4.0018 }, { "idx": 29, "x": 17.38, "z": 20.5, "y0": 0, "y1": 3.6, "hw": 4.26, "hd": 0.12, "s": -1, "c": 0, "R": 4.2617 }, { "idx": 30, "x": 9.62, "z": 17.8, "y0": 0, "y1": 3.6, "hw": 1.8, "hd": 0.12, "s": -1, "c": 0, "R": 1.804 }, { "idx": 31, "x": 9.62, "z": 23.2, "y0": 0, "y1": 3.6, "hw": 1.8, "hd": 0.12, "s": -1, "c": 0, "R": 1.804 }, { "idx": 32, "x": 11.9, "z": 16.9, "y0": 0.16, "y1": 0.84, "hw": 0.525, "hd": 0.33, "s": 0, "c": 1, "R": 0.6201 }, { "idx": 33, "x": 13.3, "z": 18.3, "y0": 0, "y1": 0.58, "hw": 0.55, "hd": 0.275, "s": -1, "c": 0, "R": 0.6149 }, { "idx": 34, "x": 13.3, "z": 20.5, "y0": 0, "y1": 0.58, "hw": 0.55, "hd": 0.275, "s": -1, "c": 0, "R": 0.6149 }, { "idx": 35, "x": 13.3, "z": 22.7, "y0": 0, "y1": 0.58, "hw": 0.55, "hd": 0.275, "s": -1, "c": 0, "R": 0.6149 }, { "idx": 36, "x": 11.5, "z": 18.3, "y0": 0, "y1": 0.58, "hw": 0.55, "hd": 0.275, "s": -1, "c": 0, "R": 0.6149 }, { "idx": 37, "x": 11.5, "z": 20.5, "y0": 0, "y1": 0.58, "hw": 0.55, "hd": 0.275, "s": -1, "c": 0, "R": 0.6149 }, { "idx": 38, "x": 11.5, "z": 22.7, "y0": 0, "y1": 0.58, "hw": 0.55, "hd": 0.275, "s": -1, "c": 0, "R": 0.6149 }, { "idx": 39, "x": 15.9, "z": 23.5, "y0": 0, "y1": 0.72, "hw": 0.75, "hd": 0.4, "s": -1, "c": 0, "R": 0.85 }, { "idx": 40, "x": 16.1, "z": 16.9, "y0": 0, "y1": 1.7, "hw": 0.8, "hd": 0.18, "s": 0, "c": 1, "R": 0.82 }, { "idx": 41, "x": 14, "z": -10.38, "y0": 0, "y1": 3.4, "hw": 0.12, "hd": 3.75, "s": -1, "c": 0, "R": 3.7519 }, { "idx": 42, "x": 14, "z": -1.62, "y0": 0, "y1": 3.4, "hw": 0.12, "hd": 3.75, "s": -1, "c": 0, "R": 3.7519 }, { "idx": 43, "x": 17.63, "z": -6, "y0": 0, "y1": 3.4, "hw": 4.26, "hd": 0.12, "s": -1, "c": 0, "R": 4.2617 }, { "idx": 44, "x": 10.37, "z": -8.7, "y0": 0, "y1": 3.4, "hw": 1.8, "hd": 0.12, "s": -1, "c": 0, "R": 1.804 }, { "idx": 45, "x": 10.37, "z": -3.3, "y0": 0, "y1": 3.4, "hw": 1.8, "hd": 0.12, "s": -1, "c": 0, "R": 1.804 }, { "idx": 46, "x": 11.1, "z": -3.4, "y0": 0, "y1": 0.5, "hw": 0.85, "hd": 0.225, "s": 1, "c": 0, "R": 0.8793 }, { "idx": 47, "x": 12.4, "z": -2.1, "y0": 0, "y1": 0.6, "hw": 0.27, "hd": 0.27, "s": -0.9553, "c": 0.2955, "R": 0.3818 }, { "idx": 48, "x": 12.4, "z": -2.05, "y0": 0.6, "y1": 1.02, "hw": 0.18, "hd": 0.18, "s": -0.6967, "c": 0.7174, "R": 0.2546 }, { "idx": 49, "x": 13.6, "z": -8.6, "y0": 0, "y1": 1.02, "hw": 1.4, "hd": 0.35, "s": 0, "c": 1, "R": 1.4431 }, { "idx": 50, "x": 15.2, "z": -2.1, "y0": 0, "y1": 2, "hw": 1.2, "hd": 0.18, "s": 0, "c": -1, "R": 1.2134 }, { "idx": 51, "x": 17.1, "z": -5.2, "y0": 0, "y1": 0.85, "hw": 1.4, "hd": 0.35, "s": -1, "c": 0, "R": 1.4431 }, { "idx": 52, "x": 12.5, "z": -29.88, "y0": 0, "y1": 3.3, "hw": 0.12, "hd": 4, "s": -1, "c": 0, "R": 4.0018 }, { "idx": 53, "x": 12.5, "z": -21.12, "y0": 0, "y1": 3.3, "hw": 0.12, "hd": 4, "s": -1, "c": 0, "R": 4.0018 }, { "idx": 54, "x": 16.38, "z": -25.5, "y0": 0, "y1": 3.3, "hw": 4.26, "hd": 0.12, "s": -1, "c": 0, "R": 4.2617 }, { "idx": 55, "x": 8.62, "z": -28.2, "y0": 0, "y1": 3.3, "hw": 1.8, "hd": 0.12, "s": -1, "c": 0, "R": 1.804 }, { "idx": 56, "x": 8.62, "z": -22.8, "y0": 0, "y1": 3.3, "hw": 1.8, "hd": 0.12, "s": -1, "c": 0, "R": 1.804 }, { "idx": 57, "x": 15.7, "z": -28.9, "y0": 0.16, "y1": 0.84, "hw": 0.525, "hd": 0.33, "s": -1, "c": 0, "R": 0.6201 }, { "idx": 58, "x": 11.3, "z": -21.6, "y0": 0, "y1": 0.55, "hw": 0.245, "hd": 0.245, "s": -0.9801, "c": 0.1987, "R": 0.3465 }, { "idx": 59, "x": 12.3, "z": -27.7, "y0": 0, "y1": 0.72, "hw": 0.8, "hd": 0.5, "s": -1, "c": 0, "R": 0.9434 }, { "idx": 60, "x": 14.9, "z": -22.1, "y0": 0, "y1": 0.7, "hw": 0.5, "hd": 1, "s": -1, "c": 0, "R": 1.118 }, { "idx": 61, "x": 16.1, "z": -25.1, "y0": 0, "y1": 1.9, "hw": 0.8, "hd": 0.18, "s": -1, "c": 0, "R": 0.82 }, { "idx": 62, "x": 16, "z": -23.7, "y0": 0, "y1": 0.9, "hw": 0.25, "hd": 0.2, "s": -1, "c": 0, "R": 0.3202 }, { "idx": 63, "x": -14.5, "z": -3.5, "y0": 0, "y1": 12, "hw": 2.5, "hd": 2.5, "s": 1, "c": 0, "R": 3.5355 }, { "idx": 64, "x": 0, "z": 0, "y0": 0, "y1": 1.2, "r": 2.4 }, { "idx": 65, "x": -7.9, "z": 13.4, "y0": 0, "y1": 0.72, "hw": 0.3, "hd": 0.3, "s": 0, "c": 1, "R": 0.4243 }, { "idx": 66, "x": -7.6, "z": 15.6, "y0": 0, "y1": 0.72, "hw": 0.3, "hd": 0.3, "s": 0, "c": 1, "R": 0.4243 }, { "idx": 67, "x": -9.9, "z": 4.4, "y0": 0, "y1": 0.8, "hw": 1.3, "hd": 0.5, "s": 1, "c": 0, "R": 1.3928 }, { "idx": 68, "x": -9.7, "z": 2.65, "y0": 0, "y1": 0.55, "hw": 0.245, "hd": 0.245, "s": 0.9801, "c": -0.1987, "R": 0.3465 }, { "idx": 69, "x": 3.6, "z": 4.4, "y0": 0, "y1": 0.5, "hw": 0.85, "hd": 0.225, "s": -0.5985, "c": -0.8011, "R": 0.8793 }, { "idx": 70, "x": -4, "z": -4.2, "y0": 0, "y1": 0.5, "hw": 0.85, "hd": 0.225, "s": 0.7174, "c": 0.6967, "R": 0.8793 }, { "idx": 71, "x": -5.6, "z": 30, "y0": 0.08, "y1": 0.48, "r": 0.16 }, { "idx": 72, "x": 5.6, "z": 17, "y0": 0.08, "y1": 0.48, "r": 0.16 }, { "idx": 73, "x": -6, "z": 6, "y0": 0.08, "y1": 0.48, "r": 0.16 }, { "idx": 74, "x": 7.4, "z": -9.5, "y0": 0.08, "y1": 0.48, "r": 0.16 }, { "idx": 75, "x": -5.6, "z": -20, "y0": 0.08, "y1": 0.48, "r": 0.16 }, { "idx": 76, "x": 5.6, "z": -28.6, "y0": 0.08, "y1": 0.48, "r": 0.16 }, { "idx": 77, "x": -7.2, "z": 26.5, "y0": 0, "y1": 0.9, "r": 0.36 }, { "idx": 78, "x": -7.1, "z": 25.5, "y0": 0, "y1": 0.7, "hw": 0.32, "hd": 0.32, "s": 0.9958, "c": -0.0915, "R": 0.4525 }, { "idx": 79, "x": 7.6, "z": 25.6, "y0": 0, "y1": 0.9, "r": 0.36 }, { "idx": 80, "x": 7.7, "z": 24.6, "y0": 0, "y1": 0.7, "hw": 0.32, "hd": 0.32, "s": 0.9558, "c": 0.2939, "R": 0.4525 }, { "idx": 81, "x": -7.8, "z": -28.6, "y0": 0, "y1": 0.9, "r": 0.36 }, { "idx": 82, "x": -7.7, "z": -29.6, "y0": 0, "y1": 0.7, "hw": 0.32, "hd": 0.32, "s": 0.4484, "c": 0.8939, "R": 0.4525 }, { "idx": 83, "x": 7.7, "z": -16.6, "y0": 0, "y1": 0.9, "r": 0.36 }, { "idx": 84, "x": 7.8, "z": -17.6, "y0": 0, "y1": 0.7, "hw": 0.32, "hd": 0.32, "s": 0.8332, "c": -0.553, "R": 0.4525 }, { "idx": 85, "x": 8.5, "z": 2.6, "y0": -1, "y1": 3, "r": 0.42 }, { "idx": 86, "x": -8.6, "z": 16.6, "y0": -1, "y1": 3, "r": 0.448 }, { "idx": 87, "x": 6.6, "z": -21, "y0": -1, "y1": 3, "r": 0.336 }, { "idx": 88, "x": -20, "z": 5, "y0": -1, "y1": 3, "r": 0.56 }, { "idx": 89, "x": 20, "z": -2, "y0": -1, "y1": 3, "r": 0.56 }, { "idx": 90, "x": -19, "z": 36, "y0": -1, "y1": 3, "r": 0.56 }, { "idx": 91, "x": 3.4, "z": 9, "y0": 0, "y1": 1, "hw": 0.85, "hd": 1.2, "s": 0.4794, "c": 0.8776, "R": 1.4705 }, { "idx": 92, "x": -8.6, "z": 28, "y0": 0, "y1": 6.1, "r": 0.2 }, { "idx": 93, "x": 9, "z": 27.4, "y0": 0, "y1": 5.8, "r": 0.2 }, { "idx": 94, "x": -8.5, "z": 14.7, "y0": 0, "y1": 6, "r": 0.2 }, { "idx": 95, "x": 9, "z": 13.8, "y0": 0, "y1": 5.8, "r": 0.2 }, { "idx": 96, "x": -8.6, "z": -10.6, "y0": 0, "y1": 6.3, "r": 0.2 }, { "idx": 97, "x": 9.2, "z": -11.7, "y0": 0, "y1": 6, "r": 0.2 }, { "idx": 98, "x": -8.9, "z": -27.4, "y0": 0, "y1": 6.1, "r": 0.2 }, { "idx": 99, "x": 8.1, "z": -30.4, "y0": 0, "y1": 5.9, "r": 0.2 }, { "idx": 100, "x": -23.8, "z": 42, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 101, "x": -23.8, "z": 33.6, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 102, "x": -23.8, "z": 25.2, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 103, "x": -23.8, "z": 16.8, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 104, "x": -23.8, "z": 8.4, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 105, "x": -23.8, "z": 0, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 106, "x": -23.8, "z": -8.4, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 107, "x": -23.8, "z": -16.8, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 108, "x": -23.8, "z": -25.2, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 109, "x": -23.8, "z": -33.6, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 110, "x": -23.8, "z": -42, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 111, "x": 23.8, "z": 42, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 112, "x": 23.8, "z": 33.6, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 113, "x": 23.8, "z": 25.2, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 114, "x": 23.8, "z": 16.8, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 115, "x": 23.8, "z": 8.4, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 116, "x": 23.8, "z": 0, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 117, "x": 23.8, "z": -8.4, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 118, "x": 23.8, "z": -16.8, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 119, "x": 23.8, "z": -25.2, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 120, "x": 23.8, "z": -33.6, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 121, "x": 23.8, "z": -42, "y0": 0, "y1": 1.3, "hw": 0.2, "hd": 4.1, "s": 0, "c": 1, "R": 4.1049 }, { "idx": 122, "x": -6.3, "z": -32.5, "y0": 0, "y1": 4.1, "hw": 1.7, "hd": 1.5, "s": 0, "c": 1, "R": 2.2672 }, { "idx": 123, "x": 6.3, "z": -32.5, "y0": 0, "y1": 4.1, "hw": 1.7, "hd": 1.5, "s": 0, "c": 1, "R": 2.2672 }, { "idx": 124, "x": 0, "z": -31, "y0": 4.5, "y1": 5.5, "hw": 8.2, "hd": 0.15, "s": 0, "c": 1, "R": 8.2014 }, { "idx": 125, "x": -0.8, "z": -34, "y0": 4.5, "y1": 5.5, "hw": 7.3, "hd": 0.15, "s": 0, "c": 1, "R": 7.3015 }, { "idx": 126, "x": -8.2, "z": -32.5, "y0": 4.5, "y1": 5.5, "hw": 0.1, "hd": 1.6, "s": 0, "c": 1, "R": 1.6031 }, { "idx": 127, "x": 8.2, "z": -32.5, "y0": 4.5, "y1": 5.5, "hw": 0.1, "hd": 1.6, "s": 0, "c": 1, "R": 1.6031 }, { "idx": 128, "x": 6.8, "z": -36.1, "y0": 0, "y1": 3, "hw": 0.1, "hd": 1.8, "s": 0, "c": 1, "R": 1.8028 }, { "idx": 129, "x": -5.6, "z": -32.5, "y0": 0, "y1": 5.23, "hw": 0.5, "hd": 0.3, "s": 0, "c": 1, "R": 0.5831 }, { "idx": 130, "x": -4.9, "z": -7.8, "y0": 0, "y1": 3, "r": 2.45 }, { "idx": 131, "x": -6.7, "z": 9.6, "y0": 0, "y1": 2.4, "hw": 0.55, "hd": 0.15, "s": 1, "c": 0, "R": 0.5701 }, { "idx": 132, "x": 7.2, "z": -13.4, "y0": 0, "y1": 2.4, "hw": 0.55, "hd": 0.15, "s": -1, "c": 0, "R": 0.5701 }, { "idx": 133, "x": -13.5, "z": -43.5, "y0": 0, "y1": 3, "hw": 10.2, "hd": 0.25, "s": 0, "c": 1, "R": 10.2031 }, { "idx": 134, "x": -5.4, "z": -41.9, "y0": 0, "y1": 0.73, "hw": 1.4, "hd": 0.2, "s": 0, "c": 1, "R": 1.4142 }, { "idx": 135, "x": 13.5, "z": -43.5, "y0": 0, "y1": 3, "hw": 10.2, "hd": 0.25, "s": 0, "c": 1, "R": 10.2031 }, { "idx": 136, "x": 5.4, "z": -41.9, "y0": 0, "y1": 0.73, "hw": 1.4, "hd": 0.2, "s": 0, "c": 1, "R": 1.4142 }, { "idx": 137, "x": 5.3, "z": -40.3, "y0": 0, "y1": 2.6, "hw": 1.1, "hd": 1.1, "s": 0, "c": 1, "R": 1.5556 }, { "idx": 138, "x": 0, "z": -42.8, "y0": 0, "y1": 3, "hw": 3.5, "hd": 0.3, "s": 0, "c": 1, "R": 3.5128 }, { "idx": 139, "x": -2.7, "z": -50.3, "y0": 1.0056, "y1": 1.7356, "hw": 1.12, "hd": 0.2, "s": 0, "c": 1, "R": 1.1377 }, { "idx": 140, "x": 2.7, "z": -50.3, "y0": 1.0056, "y1": 1.7356, "hw": 1.12, "hd": 0.2, "s": 0, "c": 1, "R": 1.1377 }];
      var VALSOURD_PLATS = [{ "idx": 0, "x": -8.5, "z": 11, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": 1, "c": 0, "R": 1.1068 }, { "idx": 1, "x": -8.5, "z": 34, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": 1, "c": 0, "R": 1.1068 }, { "idx": 2, "x": 9, "z": 33, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": -1, "c": 0, "R": 1.1068 }, { "idx": 3, "x": 9.5, "z": 8, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": -1, "c": 0, "R": 1.1068 }, { "idx": 4, "x": -9, "z": -21, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": 1, "c": 0, "R": 1.1068 }, { "idx": 5, "x": -8.5, "z": -33, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": 1, "c": 0, "R": 1.1068 }, { "idx": 6, "x": 9, "z": -37, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": -1, "c": 0, "R": 1.1068 }, { "idx": 7, "x": -17, "z": 22, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": 1, "c": 0, "R": 1.1068 }, { "idx": 8, "x": 17, "z": -16, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": -1, "c": 0, "R": 1.1068 }, { "idx": 9, "x": -17.5, "z": -12, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": 1, "c": 0, "R": 1.1068 }, { "idx": 10, "x": 18, "z": 28, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": -1, "c": 0, "R": 1.1068 }, { "idx": 11, "x": -5.0617, "z": -11.8673, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": 0.4794, "c": 0.8776, "R": 1.1068 }, { "idx": 12, "x": 17.5, "z": 14, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": -1, "c": 0, "R": 1.1068 }, { "idx": 13, "x": -12.5, "z": 22.5, "y0": 0, "y1": 0.06, "hw": 4, "hd": 3.5, "s": 1, "c": 0, "R": 5.3151 }, { "idx": 14, "x": -8.5, "z": 22.5, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": 1, "c": 0, "R": 1.1068 }, { "idx": 15, "x": 13.5, "z": 20.5, "y0": 0, "y1": 0.06, "hw": 4.5, "hd": 4, "s": -1, "c": 0, "R": 6.0208 }, { "idx": 16, "x": 9, "z": 20.5, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": -1, "c": 0, "R": 1.1068 }, { "idx": 17, "x": 14, "z": -6, "y0": 0, "y1": 0.06, "hw": 4.5, "hd": 3.75, "s": -1, "c": 0, "R": 5.8577 }, { "idx": 18, "x": 9.75, "z": -6, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": -1, "c": 0, "R": 1.1068 }, { "idx": 19, "x": 12.5, "z": -25.5, "y0": 0, "y1": 0.06, "hw": 4.5, "hd": 4, "s": -1, "c": 0, "R": 6.0208 }, { "idx": 20, "x": 8, "z": -25.5, "y0": -0.02, "y1": 0.1, "hw": 1.05, "hd": 0.35, "s": -1, "c": 0, "R": 1.1068 }, { "idx": 21, "x": 0, "z": -32.5, "y0": 4.1, "y1": 4.45, "hw": 8.2, "hd": 1.65, "s": 0, "c": 1, "R": 8.3644 }, { "idx": 22, "x": 7.6, "z": -34.35, "y0": 0, "y1": 4.12, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 23, "x": 7.6, "z": -34.72, "y0": 0, "y1": 3.82, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 24, "x": 7.6, "z": -35.09, "y0": 0, "y1": 3.52, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 25, "x": 7.6, "z": -35.46, "y0": 0, "y1": 3.22, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 26, "x": 7.6, "z": -35.83, "y0": 0, "y1": 2.92, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 27, "x": 7.6, "z": -36.2, "y0": 0, "y1": 2.62, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 28, "x": 7.6, "z": -36.57, "y0": 0, "y1": 2.32, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 29, "x": 7.6, "z": -36.94, "y0": 0, "y1": 2.02, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 30, "x": 7.6, "z": -37.31, "y0": 0, "y1": 1.72, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 31, "x": 7.6, "z": -37.68, "y0": 0, "y1": 1.42, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 32, "x": 7.6, "z": -38.05, "y0": 0, "y1": 1.12, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 33, "x": 7.6, "z": -38.42, "y0": 0, "y1": 0.82, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 34, "x": 7.6, "z": -38.79, "y0": 0, "y1": 0.52, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }, { "idx": 35, "x": 7.6, "z": -39.16, "y0": 0, "y1": 0.22, "hw": 0.7, "hd": 0.19, "s": 0, "c": 1, "R": 0.7253 }];
      var VALSOURD_ROOMS = [{ "x": -12.5, "z": 22.5, "hw": 3.8, "hd": 3.4, "c": 0, "s": 1, "top": 2.85 }, { "x": 13.5, "z": 20.5, "hw": 4.3, "hd": 3.9, "c": 0, "s": -1, "top": 3.25 }, { "x": 14, "z": -6, "hw": 4.3, "hd": 3.65, "c": 0, "s": -1, "top": 3.05 }, { "x": 12.5, "z": -25.5, "hw": 4.3, "hd": 3.9, "c": 0, "s": -1, "top": 2.95 }];
      module.exports = {
        VALSOURD_SPAWN,
        VALSOURD_SPAWN_POINTS,
        VALSOURD_COLLIDERS,
        VALSOURD_PLATS,
        VALSOURD_ROOMS
      };
    }
  });

  // shared/sim.js
  var require_sim = __commonJS({
    "shared/sim.js"(exports, module) {
      var {
        VALSOURD_SPAWN,
        VALSOURD_SPAWN_POINTS,
        VALSOURD_COLLIDERS,
        VALSOURD_PLATS
      } = require_worldData();
      var {
        BTN_JUMP: BTN_JUMP2,
        BTN_SPRINT: BTN_SPRINT2,
        BTN_CROUCH: BTN_CROUCH2,
        BTN_GRAPPLE: BTN_GRAPPLE2
      } = require_schemas();
      var SIM_CONSTANTS2 = {
        TICK_RATE: 50,
        // 50 Hz fixed simulation tick (20.0 ms exact)
        SUB_STEPS: 2,
        // 2 sous-pas physiques = 100 Hz d'intégration collision/gravité
        PATCH_RATE_HZ: 25,
        // 25 Hz patchs binaires différentiels (40 ms)
        PATCH_RATE_MS: 40,
        INTERP_DELAY_MS: 75,
        // ~1.875 intervalle de patch pour une interpolation distante ultra-lisse
        WALK_SPEED: 2.55,
        SPRINT_SPEED: 4.45,
        CROUCH_SPEED: 1.25,
        ACCEL_RATE: 10,
        JUMP_VEL: 8.2,
        GRAVITY: 19.5,
        PLAYER_RADIUS: 0.27,
        EYE_STAND: 1.4,
        EYE_CROUCH: 0.94,
        MAX_Y: 21,
        MAX_R: 112,
        GRAPPLE_RANGE: 68,
        RESP_DELAY_MS: 2600,
        ROUND_DURATION_SEC: 60
      };
      function clamp2(v, min, max) {
        return v < min ? min : v > max ? max : v;
      }
      function wrapAngle2(a) {
        let r = a;
        while (r > Math.PI) r -= Math.PI * 2;
        while (r < -Math.PI) r += Math.PI * 2;
        return r;
      }
      function noiseValsourd(x, z) {
        return Math.sin(x * 0.31 + z * 0.17) * 0.5 + Math.sin(x * 0.13 - z * 0.27 + 2) * 0.5 + Math.sin(x * 0.9 + 1) * Math.sin(z * 0.83) * 0.3;
      }
      function valsourdGround(x, z) {
        const m = Math.max(Math.abs(x) - 24, Math.abs(z) - 45, 0);
        if (m <= 0) return 0;
        return Math.min(9, m * m * 0.035) + noiseValsourd(x, z) * 0.4 * clamp2(m / 6, 0, 1);
      }
      function createSimWorld2() {
        return {
          colliders: VALSOURD_COLLIDERS,
          plats: VALSOURD_PLATS,
          spawn: VALSOURD_SPAWN,
          spawns: VALSOURD_SPAWN_POINTS,
          collapsedSet: /* @__PURE__ */ new Set()
        };
      }
      function isColliderOff(c, world) {
        return !!(world && world.collapsedSet && world.collapsedSet.has(c.idx));
      }
      function computeSupportY(x, z, curY, world) {
        let gY = valsourdGround(x, z);
        const plats = world ? world.plats : VALSOURD_PLATS;
        for (let i = 0; i < plats.length; i++) {
          const p = plats[i];
          if (p.y1 <= curY + 0.92 && p.y1 > gY) {
            const ox = x - p.x;
            const oz = z - p.z;
            const lx = ox * p.c - oz * p.s;
            const lz = ox * p.s + oz * p.c;
            if (Math.abs(lx) <= p.hw + 0.3 && Math.abs(lz) <= p.hd + 0.3) {
              gY = p.y1;
            }
          }
        }
        const cols = world ? world.colliders : VALSOURD_COLLIDERS;
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i];
          if (isColliderOff(c, world)) continue;
          if (c.y1 <= curY + 0.78 && c.y1 > gY && c.y1 >= curY - 2) {
            if (c.r !== void 0) {
              if (Math.hypot(x - c.x, z - c.z) <= c.r + 0.34) gY = c.y1;
            } else {
              const ox = x - c.x;
              const oz = z - c.z;
              if (Math.abs(ox * c.c - oz * c.s) <= c.hw + 0.34 && Math.abs(ox * c.s + oz * c.c) <= c.hd + 0.34) {
                gY = c.y1;
              }
            }
          }
        }
        return gY;
      }
      function isSolid(x, z, radius, yMin, yMax, world) {
        const cols = world ? world.colliders : VALSOURD_COLLIDERS;
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i];
          if (isColliderOff(c, world) || c.y1 < yMin || c.y0 > yMax) continue;
          const ox = x - c.x;
          const oz = z - c.z;
          if (c.r !== void 0) {
            const rr = c.r + radius;
            if (ox * ox + oz * oz < rr * rr) return c;
            continue;
          }
          if (Math.abs(ox) > c.R + radius || Math.abs(oz) > c.R + radius) continue;
          if (Math.abs(ox * c.c - oz * c.s) < c.hw + radius && Math.abs(ox * c.s + oz * c.c) < c.hd + radius) {
            return c;
          }
        }
        return null;
      }
      function pushOut(pos, radius, world) {
        const cols = world ? world.colliders : VALSOURD_COLLIDERS;
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i];
          if (isColliderOff(c, world) || c.y1 < pos.y + 0.32 || c.y0 > pos.y + 1.1) continue;
          const ax = pos.x - c.x;
          const az = pos.z - c.z;
          if (c.r !== void 0) {
            const d = Math.hypot(ax, az);
            const minD = c.r + radius;
            if (d < minD && d > 1e-4) {
              pos.x += ax / d * (minD - d);
              pos.z += az / d * (minD - d);
            }
            continue;
          }
          if (Math.abs(ax) > c.R + radius || Math.abs(az) > c.R + radius) continue;
          const rx = ax * c.c - az * c.s;
          const rz = ax * c.s + az * c.c;
          const cx = clamp2(rx, -c.hw, c.hw);
          const cz = clamp2(rz, -c.hd, c.hd);
          let bx = rx - cx;
          let bz = rz - cz;
          const h = Math.hypot(bx, bz);
          if (h > radius) continue;
          let push;
          if (h < 1e-4) {
            const ux = c.hw - Math.abs(rx);
            const uz = c.hd - Math.abs(rz);
            if (ux < uz) {
              bx = Math.sign(rx) || 1;
              bz = 0;
              push = ux + radius;
            } else {
              bx = 0;
              bz = Math.sign(rz) || 1;
              push = uz + radius;
            }
          } else {
            bx /= h;
            bz /= h;
            push = radius - h;
          }
          pos.x += (bx * c.c + bz * c.s) * push;
          pos.z += (-bx * c.s + bz * c.c) * push;
        }
      }
      function lookDirFromAngles(yaw, pitch) {
        const cp = Math.cos(pitch);
        return {
          x: -Math.sin(yaw) * cp,
          y: -Math.sin(pitch),
          z: -Math.cos(yaw) * cp
        };
      }
      function rayObbHit(ox, oy, oz, dx, dy, dz, box, minT, maxT) {
        const relX = ox - box.x;
        const relZ = oz - box.z;
        const lox = relX * box.c - relZ * box.s;
        const loz = relX * box.s + relZ * box.c;
        const ldx = dx * box.c - dz * box.s;
        const ldz = dx * box.s + dz * box.c;
        let tMin = minT;
        let tMax = maxT;
        if (Math.abs(ldx) < 1e-8) {
          if (lox < -box.hw || lox > box.hw) return -1;
        } else {
          let t1 = (-box.hw - lox) / ldx;
          let t2 = (box.hw - lox) / ldx;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
          }
          if (t1 > tMin) tMin = t1;
          if (t2 < tMax) tMax = t2;
          if (tMin > tMax) return -1;
        }
        if (Math.abs(dy) < 1e-8) {
          if (oy < box.y0 || oy > box.y1) return -1;
        } else {
          let t1 = (box.y0 - oy) / dy;
          let t2 = (box.y1 - oy) / dy;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
          }
          if (t1 > tMin) tMin = t1;
          if (t2 < tMax) tMax = t2;
          if (tMin > tMax) return -1;
        }
        if (Math.abs(ldz) < 1e-8) {
          if (loz < -box.hd || loz > box.hd) return -1;
        } else {
          let t1 = (-box.hd - loz) / ldz;
          let t2 = (box.hd - loz) / ldz;
          if (t1 > t2) {
            const tmp = t1;
            t1 = t2;
            t2 = tmp;
          }
          if (t1 > tMin) tMin = t1;
          if (t2 < tMax) tMax = t2;
          if (tMin > tMax) return -1;
        }
        return tMin >= minT && tMin <= maxT ? tMin : -1;
      }
      function rayCylinderHit(ox, oy, oz, dx, dy, dz, cyl, minT, maxT) {
        const rx = ox - cyl.x;
        const rz = oz - cyl.z;
        const a = dx * dx + dz * dz;
        let tMin = minT;
        let tMax = maxT;
        if (a < 1e-8) {
          if (rx * rx + rz * rz > cyl.r * cyl.r) return -1;
        } else {
          const b = rx * dx + rz * dz;
          const c = rx * rx + rz * rz - cyl.r * cyl.r;
          const disc = b * b - a * c;
          if (disc < 0) return -1;
          const sq = Math.sqrt(disc);
          const t1 = (-b - sq) / a;
          const t2 = (-b + sq) / a;
          if (t1 > tMin) tMin = t1;
          if (t2 < tMax) tMax = t2;
          if (tMin > tMax) return -1;
        }
        if (Math.abs(dy) < 1e-8) {
          if (oy < cyl.y0 || oy > cyl.y1) return -1;
        } else {
          let ty1 = (cyl.y0 - oy) / dy;
          let ty2 = (cyl.y1 - oy) / dy;
          if (ty1 > ty2) {
            const tmp = ty1;
            ty1 = ty2;
            ty2 = tmp;
          }
          if (ty1 > tMin) tMin = ty1;
          if (ty2 < tMax) tMax = ty2;
          if (tMin > tMax) return -1;
        }
        return tMin >= minT && tMin <= maxT ? tMin : -1;
      }
      function raycastWorldSim(ox, oy, oz, dx, dy, dz, maxDist, world) {
        let bestT = maxDist;
        let hitType = null;
        let colliderIdx = -1;
        const minT = 0.25;
        const cols = world ? world.colliders : VALSOURD_COLLIDERS;
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i];
          if (isColliderOff(c, world)) continue;
          const t2 = c.r !== void 0 ? rayCylinderHit(ox, oy, oz, dx, dy, dz, c, minT, bestT) : rayObbHit(ox, oy, oz, dx, dy, dz, c, minT, bestT);
          if (t2 > 0 && t2 < bestT) {
            bestT = t2;
            hitType = "wall";
            colliderIdx = c.idx;
          }
        }
        const plats = world ? world.plats : VALSOURD_PLATS;
        for (let i = 0; i < plats.length; i++) {
          const p = plats[i];
          const t2 = rayObbHit(ox, oy, oz, dx, dy, dz, p, minT, bestT);
          if (t2 > 0 && t2 < bestT) {
            bestT = t2;
            hitType = "plat";
            colliderIdx = -1;
          }
        }
        const step = 0.45;
        for (let t2 = 0.45; t2 < bestT; t2 += step) {
          const px = ox + dx * t2;
          const py = oy + dy * t2;
          const pz = oz + dz * t2;
          const gy = valsourdGround(px, pz);
          if (py <= gy) {
            let lo = Math.max(0.25, t2 - step);
            let hi = t2;
            for (let k = 0; k < 4; k++) {
              const mid = (lo + hi) * 0.5;
              if (oy + dy * mid <= valsourdGround(ox + dx * mid, oz + dz * mid)) hi = mid;
              else lo = mid;
            }
            if (hi < bestT) {
              bestT = hi;
              hitType = "ground";
              colliderIdx = -1;
            }
            break;
          }
        }
        return {
          hit: hitType !== null,
          dist: bestT,
          x: ox + dx * bestT,
          y: oy + dy * bestT,
          z: oz + dz * bestT,
          type: hitType,
          colliderIdx
        };
      }
      function raySphereHit(ox, oy, oz, dx, dy, dz, cx, cy, cz, r, maxDist) {
        const ocx = ox - cx;
        const ocy = oy - cy;
        const ocz = oz - cz;
        const b = ocx * dx + ocy * dy + ocz * dz;
        const disc = b * b - (ocx * ocx + ocy * ocy + ocz * ocz - r * r);
        if (disc < 0) return -1;
        const t2 = -b - Math.sqrt(disc);
        return t2 > 0.08 && t2 < maxDist ? t2 : -1;
      }
      function testPlayerHitboxes(ox, oy, oz, dx, dy, dz, tx, ty, tz, crouch, maxDist, baseDmg, hsMult = 1.8, legMult = 0.85) {
        const headY = ty + (crouch ? 1.14 : 1.62);
        const chestY = ty + (crouch ? 0.72 : 1.05);
        const legY = ty + (crouch ? 0.36 : 0.45);
        const hDist = raySphereHit(ox, oy, oz, dx, dy, dz, tx, headY, tz, 0.38, maxDist);
        if (hDist > 0) {
          return { hit: true, dist: hDist, hs: true, part: "head", dmg: Math.max(1, Math.round(baseDmg * hsMult)) };
        }
        const cDist = raySphereHit(ox, oy, oz, dx, dy, dz, tx, chestY, tz, 0.58, maxDist);
        if (cDist > 0) {
          return { hit: true, dist: cDist, hs: false, part: "torso", dmg: Math.max(1, Math.round(baseDmg)) };
        }
        const lDist = raySphereHit(ox, oy, oz, dx, dy, dz, tx, legY, tz, 0.52, maxDist);
        if (lDist > 0) {
          return { hit: true, dist: lDist, hs: false, part: "legs", dmg: Math.max(1, Math.round(baseDmg * legMult)) };
        }
        return null;
      }
      function stepPlayer2(ctx, state, cmd, world) {
        const totalDt = ctx && typeof ctx.dt === "number" && ctx.dt > 0 ? ctx.dt : 1 / SIM_CONSTANTS2.TICK_RATE;
        const subSteps = ctx && typeof ctx.subSteps === "number" && ctx.subSteps >= 1 ? ctx.subSteps : SIM_CONSTANTS2.SUB_STEPS;
        const subDt = totalDt / subSteps;
        const buttons = (cmd.buttons | 0) & 255;
        const prevButtons = (state.prevButtons | 0) & 255;
        const justPressed = buttons & ~prevButtons;
        state.prevButtons = buttons;
        if (!Number.isFinite(state.x)) state.x = 0;
        if (!Number.isFinite(state.y)) state.y = 0;
        if (!Number.isFinite(state.z)) state.z = 42;
        if (!Number.isFinite(state.vx)) state.vx = 0;
        if (!Number.isFinite(state.vy)) state.vy = 0;
        if (!Number.isFinite(state.vz)) state.vz = 0;
        if (!Number.isFinite(state.gx)) state.gx = 0;
        if (!Number.isFinite(state.gy)) state.gy = 0;
        if (!Number.isFinite(state.gz)) state.gz = 0;
        const wpn = (cmd.wpn | 0) & 3;
        const yaw = Number.isFinite(cmd.yaw) ? cmd.yaw : state.yaw || 0;
        const pitch = clamp2(Number.isFinite(cmd.pitch) ? cmd.pitch : state.pitch || 0, -0.85, 1.05);
        state.yaw = Math.fround(yaw);
        state.pitch = Math.fround(pitch);
        if (state.alive === false) {
          state.vx = 0;
          state.vy = 0;
          state.vz = 0;
          state.grappling = false;
          return;
        }
        let mx = Number.isFinite(cmd.moveX) ? clamp2(cmd.moveX, -1, 1) : 0;
        let mz = Number.isFinite(cmd.moveZ) ? clamp2(cmd.moveZ, -1, 1) : 0;
        const mLen = Math.hypot(mx, mz);
        if (mLen > 1) {
          mx /= mLen;
          mz /= mLen;
        }
        const crouch = !!(buttons & BTN_CROUCH2);
        const sprint = !!(buttons & BTN_SPRINT2) && !crouch && mLen > 0.05;
        state.crouch = crouch;
        if (state.grappling) {
          if (wpn !== 1 || justPressed & BTN_JUMP2 || justPressed & BTN_GRAPPLE2) {
            state.grappling = false;
            if (wpn === 1) {
              state.vy = Math.fround(Math.max(state.vy, 7.6));
              state.grounded = false;
            }
          }
        } else if (justPressed & BTN_GRAPPLE2 && wpn === 1) {
          const eyeY = state.y + (crouch ? SIM_CONSTANTS2.EYE_CROUCH : SIM_CONSTANTS2.EYE_STAND);
          const dir = lookDirFromAngles(state.yaw, state.pitch);
          const hit = raycastWorldSim(state.x, eyeY, state.z, dir.x, dir.y, dir.z, SIM_CONSTANTS2.GRAPPLE_RANGE, world);
          if (hit.hit && hit.y <= SIM_CONSTANTS2.MAX_Y - 1.5 && Math.hypot(hit.x, hit.z) <= SIM_CONSTANTS2.MAX_R) {
            state.grappling = true;
            state.gx = Math.fround(hit.x);
            state.gy = Math.fround(hit.y);
            state.gz = Math.fround(hit.z);
            state.grounded = false;
            state.vy = Math.fround(Math.max(state.vy, 3.2));
          }
        }
        let jumpPending = !!(buttons & BTN_JUMP2);
        for (let s = 0; s < subSteps; s++) {
          if (state.grappling) {
            const tx = state.gx - state.x;
            const ty = state.gy - (state.y + 1.1);
            const tz = state.gz - state.z;
            const dist = Math.hypot(tx, ty, tz);
            if (dist < 2.2) {
              state.grappling = false;
              state.vy = Math.max(state.vy, 7.6);
              state.grounded = false;
            } else {
              const pullSpeed = Math.min(24, 14 + dist * 0.25);
              const dirX = tx / dist;
              const dirY = ty / dist;
              const dirZ = tz / dist;
              const nx = state.x + dirX * pullSpeed * subDt;
              const nz = state.z + dirZ * pullSpeed * subDt;
              if (Math.hypot(nx, state.z) < SIM_CONSTANTS2.MAX_R && !isSolid(nx, state.z, 0.28, state.y + 0.4, state.y + 1.3, world)) {
                state.x = nx;
              }
              if (Math.hypot(state.x, nz) < SIM_CONSTANTS2.MAX_R && !isSolid(state.x, nz, 0.28, state.y + 0.4, state.y + 1.3, world)) {
                state.z = nz;
              }
              state.y = Math.min(SIM_CONSTANTS2.MAX_Y, state.y + dirY * pullSpeed * subDt + 1.4 * subDt);
              state.vx = dirX * pullSpeed;
              state.vz = dirZ * pullSpeed;
              state.vy = 0;
              state.grounded = false;
              if (state.y >= SIM_CONSTANTS2.MAX_Y - 0.15) {
                state.grappling = false;
              }
              continue;
            }
          }
          const maxSpd = sprint ? SIM_CONSTANTS2.SPRINT_SPEED : crouch ? SIM_CONSTANTS2.CROUCH_SPEED : SIM_CONSTANTS2.WALK_SPEED;
          const sinY = Math.sin(state.yaw);
          const cosY = Math.cos(state.yaw);
          const targetVx = (mx * cosY - mz * sinY) * maxSpd;
          const targetVz = (-mx * sinY - mz * cosY) * maxSpd;
          const kVel = 1 - Math.exp(-SIM_CONSTANTS2.ACCEL_RATE * subDt);
          state.vx += (targetVx - state.vx) * kVel;
          state.vz += (targetVz - state.vz) * kVel;
          const oldX = state.x;
          const oldZ = state.z;
          const candX = oldX + state.vx * subDt;
          const candZ = oldZ + state.vz * subDt;
          const canStep = (tx, tz) => computeSupportY(tx, tz, state.y, world) - state.y < 0.88;
          if (canStep(candX, candZ)) {
            state.x = candX;
            state.z = candZ;
          } else if (canStep(candX, oldZ)) {
            state.x = candX;
          } else if (canStep(oldX, candZ)) {
            state.z = candZ;
          }
          pushOut(state, SIM_CONSTANTS2.PLAYER_RADIUS, world);
          const distCenter = Math.hypot(state.x, state.z);
          if (distCenter > SIM_CONSTANTS2.MAX_R) {
            state.x = state.x / distCenter * SIM_CONSTANTS2.MAX_R;
            state.z = state.z / distCenter * SIM_CONSTANTS2.MAX_R;
          }
          const gY = computeSupportY(state.x, state.z, state.y, world);
          if (jumpPending && state.grounded) {
            state.vy = SIM_CONSTANTS2.JUMP_VEL;
            state.grounded = false;
            state.y += 0.03;
            jumpPending = false;
          } else if (state.grounded && state.y > gY + 0.22) {
            state.grounded = false;
          }
          if (!state.grounded) {
            state.vy -= SIM_CONSTANTS2.GRAVITY * subDt;
            state.y += state.vy * subDt;
            if (state.y >= SIM_CONSTANTS2.MAX_Y) {
              state.y = SIM_CONSTANTS2.MAX_Y;
              if (state.vy > 0) state.vy = 0;
            }
            if (state.y <= gY) {
              state.y = gY;
              state.vy = 0;
              state.grounded = true;
            }
          } else {
            state.y = gY;
            state.vy = 0;
          }
        }
        state.x = Math.fround(state.x);
        state.y = Math.fround(state.y);
        state.z = Math.fround(state.z);
        state.vx = Math.fround(state.vx);
        state.vy = Math.fround(state.vy);
        state.vz = Math.fround(state.vz);
      }
      function pickSpawnPoint(existingPlayers, world) {
        const pts = world && world.spawns || VALSOURD_SPAWN_POINTS;
        if (!existingPlayers || existingPlayers.length === 0) {
          const p0 = pts[0];
          return { x: p0.x, y: computeSupportY(p0.x, p0.z, 2, world), z: p0.z, yaw: p0.ry || 0 };
        }
        let best = pts[0];
        let bestMinDist = -1;
        for (let i = 0; i < pts.length; i++) {
          const sp = pts[i];
          let minD = Infinity;
          for (let j = 0; j < existingPlayers.length; j++) {
            const pl = existingPlayers[j];
            if (!pl || pl.alive === false) continue;
            const d = Math.hypot(pl.x - sp.x, pl.z - sp.z);
            if (d < minD) minD = d;
          }
          if (minD > bestMinDist) {
            bestMinDist = minD;
            best = sp;
          }
        }
        return {
          x: best.x,
          y: computeSupportY(best.x, best.z, 2, world),
          z: best.z,
          yaw: best.ry || 0
        };
      }
      module.exports = {
        SIM_CONSTANTS: SIM_CONSTANTS2,
        clamp: clamp2,
        wrapAngle: wrapAngle2,
        valsourdGround,
        createSimWorld: createSimWorld2,
        computeSupportY,
        isSolid,
        pushOut,
        lookDirFromAngles,
        raycastWorldSim,
        raySphereHit,
        testPlayerHitboxes,
        stepPlayer: stepPlayer2,
        pickSpawnPoint
      };
    }
  });

  // client/colyseus-client.js
  var {
    Client: Client2,
    Callbacks: Callbacks2,
    Predict: Predict2,
    CloseCode: CloseCode2,
    classifyDrift: classifyDrift2
  } = (init_build3(), __toCommonJS(build_exports2));
  var {
    BTN_JUMP,
    BTN_SPRINT,
    BTN_CROUCH,
    BTN_ADS,
    BTN_SHOOT,
    BTN_RELOAD,
    BTN_GRAPPLE,
    AXE_HELD,
    AXE_FLYING,
    AXE_STUCK,
    AXE_RETURNING,
    PREDICTED_PLAYER_FIELDS,
    MoveInput,
    GameRoomState
  } = require_schemas();
  var { WEAPONS, getWeaponByIndex } = require_weapons();
  var {
    SIM_CONSTANTS,
    clamp,
    wrapAngle,
    createSimWorld,
    stepPlayer
  } = require_sim();
  var ROOM_TYPE = "valsourd_fps";
  var RECONN_STORAGE_KEY = "porteuse.colyseus.reconn.v1";
  var NetworkTelemetryTracker = class {
    constructor() {
      this.connState = "HORS LIGNE";
      this.rttMs = null;
      this.smoothedRttMs = null;
      this.jitterMs = 0;
      this.lossPct = 0;
      this.txMsgsTotal = 0;
      this.rxMsgsTotal = 0;
      this.txBytesTotal = 0;
      this.rxBytesTotal = 0;
      this.lastTxBytes = 0;
      this.lastRxBytes = 0;
      this.avgTxBytes = 0;
      this.avgRxBytes = 0;
      this.txMsgPerSec = 0;
      this.rxMsgPerSec = 0;
      this.txKBps = 0;
      this.rxKBps = 0;
      this._winTxMsgs = 0;
      this._winRxMsgs = 0;
      this._winTxBytes = 0;
      this._winRxBytes = 0;
      this._lastRateTs = performance.now();
      this._probeSeq = 0;
      this._pendingProbes = /* @__PURE__ */ new Map();
      this._probesSent = 0;
      this._probesAcked = 0;
      this._probesLost = 0;
      this._lastProbeRtt = null;
      this._probeJitterEma = 0;
      this.serverTickRate = SIM_CONSTANTS.TICK_RATE;
      this.serverPatchRate = SIM_CONSTANTS.PATCH_RATE_HZ;
      this.serverSimMs = 0;
      this.clientSimMs = 0;
      this.sentInputs = 0;
      this.ackedInputs = 0;
      this.pendingInputs = 0;
      this.driftEma = 0;
      this.driftPeak = 0;
      this.lastCorrection = 0;
      this.driftVerdict = "SYNCHRO";
      this.fps = 60;
      this.frameMs = 16.6;
      this.frameP95Ms = 16.6;
      this.cpuRenderMs = 1.5;
      this._frameSamples = [];
      this._lastRafTs = 0;
    }
    resetSession() {
      this.rttMs = null;
      this.smoothedRttMs = null;
      this.jitterMs = 0;
      this.lossPct = 0;
      this.txMsgsTotal = 0;
      this.rxMsgsTotal = 0;
      this.txBytesTotal = 0;
      this.rxBytesTotal = 0;
      this.lastTxBytes = 0;
      this.lastRxBytes = 0;
      this.avgTxBytes = 0;
      this.avgRxBytes = 0;
      this.txMsgPerSec = 0;
      this.rxMsgPerSec = 0;
      this.txKBps = 0;
      this.rxKBps = 0;
      this._winTxMsgs = 0;
      this._winRxMsgs = 0;
      this._winTxBytes = 0;
      this._winRxBytes = 0;
      this._pendingProbes.clear();
      this._probesSent = 0;
      this._probesAcked = 0;
      this._probesLost = 0;
      this._lastProbeRtt = null;
      this._probeJitterEma = 0;
      this.sentInputs = 0;
      this.ackedInputs = 0;
      this.pendingInputs = 0;
      this.driftEma = 0;
      this.driftPeak = 0;
      this.lastCorrection = 0;
      this.driftVerdict = "SYNCHRO";
    }
    byteLen(data) {
      if (!data) return 0;
      if (typeof data.byteLength === "number") return data.byteLength;
      if (typeof data.size === "number") return data.size;
      if (typeof data === "string") return data.length;
      return 0;
    }
    recordTx(bytes) {
      this.txMsgsTotal++;
      this.txBytesTotal += bytes;
      this.lastTxBytes = bytes;
      this.avgTxBytes = this.txMsgsTotal > 0 ? Math.round(this.txBytesTotal / this.txMsgsTotal) : bytes;
      this._winTxMsgs++;
      this._winTxBytes += bytes;
    }
    recordRx(bytes) {
      this.rxMsgsTotal++;
      this.rxBytesTotal += bytes;
      this.lastRxBytes = bytes;
      this.avgRxBytes = this.rxMsgsTotal > 0 ? Math.round(this.rxBytesTotal / this.rxMsgsTotal) : bytes;
      this._winRxMsgs++;
      this._winRxBytes += bytes;
    }
    instrumentRoomSocket(room) {
      try {
        const ws = room?.connection?.transport?.ws;
        if (!ws || ws.__lpInstrumented) return;
        ws.__lpInstrumented = true;
        const origSend = ws.send.bind(ws);
        ws.send = (data, ...rest) => {
          this.recordTx(this.byteLen(data));
          return origSend(data, ...rest);
        };
        ws.addEventListener("message", (ev) => {
          this.recordRx(this.byteLen(ev.data));
        });
      } catch {
      }
    }
    sendProbe(room) {
      if (!room) return;
      const now2 = performance.now();
      for (const [seq2, sentAt] of this._pendingProbes.entries()) {
        if (now2 - sentAt > 3e3) {
          this._pendingProbes.delete(seq2);
          this._probesLost++;
        }
      }
      const seq = ++this._probeSeq;
      this._probesSent++;
      this._pendingProbes.set(seq, now2);
      this._recalcLoss();
      try {
        room.send("net_probe", { seq, clientTs: now2 });
      } catch {
      }
    }
    onProbeAck(payload) {
      if (!payload) return;
      const seq = payload.seq | 0;
      const sentAt = this._pendingProbes.get(seq);
      if (sentAt === void 0) return;
      this._pendingProbes.delete(seq);
      this._probesAcked++;
      const rtt = Math.max(0, performance.now() - sentAt);
      if (this._lastProbeRtt !== null) {
        const delta = Math.abs(rtt - this._lastProbeRtt);
        this._probeJitterEma += (delta - this._probeJitterEma) / 16;
      }
      this._lastProbeRtt = rtt;
      if (this.rttMs === null) this.rttMs = Math.round(rtt);
      else this.rttMs = Math.round(this.rttMs * 0.7 + rtt * 0.3);
      this._recalcLoss();
    }
    _recalcLoss() {
      const completed = this._probesAcked + this._probesLost;
      this.lossPct = completed > 0 ? this._probesLost / completed * 100 : 0;
    }
    recordFrame(now2, cpuMs, perfFps, perfFrameMs) {
      if (this._lastRafTs > 0) {
        const dtMs = now2 - this._lastRafTs;
        if (dtMs > 0 && dtMs < 500) {
          this._frameSamples.push(dtMs);
          if (this._frameSamples.length > 90) this._frameSamples.shift();
        }
      }
      this._lastRafTs = now2;
      if (typeof perfFps === "number" && perfFps > 0) this.fps = perfFps;
      if (typeof perfFrameMs === "number" && perfFrameMs > 0) this.frameMs = perfFrameMs;
      if (typeof cpuMs === "number" && cpuMs >= 0) this.cpuRenderMs = cpuMs;
      if (this._frameSamples.length >= 10) {
        const sorted = [...this._frameSamples].sort((a, b) => a - b);
        this.frameP95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
      } else {
        this.frameP95Ms = this.frameMs;
      }
      const elapsed = now2 - this._lastRateTs;
      if (elapsed >= 1e3) {
        const sec = elapsed / 1e3;
        this.txMsgPerSec = +(this._winTxMsgs / sec).toFixed(1);
        this.rxMsgPerSec = +(this._winRxMsgs / sec).toFixed(1);
        this.txKBps = +(this._winTxBytes / 1024 / sec).toFixed(2);
        this.rxKBps = +(this._winRxBytes / 1024 / sec).toFixed(2);
        this._winTxMsgs = 0;
        this._winRxMsgs = 0;
        this._winTxBytes = 0;
        this._winRxBytes = 0;
        this._lastRateTs = now2;
      }
    }
    updateFromNetcode(room, inputHandle, reconciler) {
      if (!room) return;
      if (room.clock) {
        const clockRtt = room.clock.smoothedRtt?.() || room.clock.rtt?.() || 0;
        const clockJit = room.clock.jitter?.() || 0;
        if (clockRtt > 0) {
          this.smoothedRttMs = Math.round(clockRtt);
          if (this.rttMs === null) this.rttMs = this.smoothedRttMs;
        }
        this.jitterMs = +Math.max(clockJit, this._probeJitterEma).toFixed(1);
      }
      if (room.state) {
        this.serverTickRate = room.state.tickRate || SIM_CONSTANTS.TICK_RATE;
        this.serverPatchRate = room.state.patchRateHz || SIM_CONSTANTS.PATCH_RATE_HZ;
        this.serverSimMs = +((room.state.serverSimUs || 0) / 1e3).toFixed(2);
      }
      if (inputHandle) {
        this.sentInputs = inputHandle.sentCount || 0;
        this.ackedInputs = inputHandle.lastProcessed || 0;
        this.pendingInputs = inputHandle.pendingCount || 0;
      }
      if (reconciler && reconciler.drift) {
        this.driftEma = +(reconciler.drift.ema || 0).toFixed(4);
        this.driftPeak = +(reconciler.drift.peak || 0).toFixed(4);
        this.lastCorrection = +(reconciler.lastCorrectionMag || 0).toFixed(4);
        try {
          const st = classifyDrift2 ? classifyDrift2(reconciler.drift, 0.25) : "matched";
          this.driftVerdict = st === "diverging" ? "DIVERGENCE" : st === "jitter" ? "GIGUE" : "SYNCHRO";
        } catch {
          this.driftVerdict = this.driftEma > 0.25 ? "DIVERGENCE" : "SYNCHRO";
        }
      }
    }
    /** Distingue explicitement les problèmes de rendu graphique 3D des problèmes réseau Wi-Fi. */
    computeDiagnosticVerdict(inRoom) {
      const gfxSlow = this.fps < 36 || this.frameP95Ms > 30;
      if (!inRoom) {
        return gfxSlow ? { level: "warn", tag: "GRAPHIQUE", text: "Rendu GPU/CPU lourd (baisse la r\xE9solution ou les ombres F10)" } : { level: "ok", tag: "SOLO OK", text: "Rendu 3D fluide \xB7 Multijoueur pr\xEAt" };
      }
      const rtt = this.smoothedRttMs ?? this.rttMs ?? 0;
      const netBad = this.connState.startsWith("RECONNEXION") || rtt > 95 || this.jitterMs > 24 || this.lossPct > 2 || this.pendingInputs > 14;
      if (gfxSlow && netBad) {
        return {
          level: "err",
          tag: "GRAPHIQUE + R\xC9SEAU",
          text: "Surcharge GPU locale ET latence/gigue Wi-Fi \xE9lev\xE9es"
        };
      }
      if (gfxSlow) {
        return {
          level: "warn",
          tag: "GRAPHIQUE LOCAL",
          text: "R\xE9seau sain, mais FPS bas : goulot GPU/CPU (ajuste F10)"
        };
      }
      if (netBad) {
        return {
          level: "warn",
          tag: "R\xC9SEAU WI-FI",
          text: "Rendu 3D fluide, mais gigue/latence r\xE9seau d\xE9tect\xE9e"
        };
      }
      return {
        level: "ok",
        tag: "NOMINAL",
        text: "Rendu 3D fluide & Synchronisation Colyseus optimale"
      };
    }
  };
  var ShColyseusMultiplayer = class {
    constructor(LP, SH, audio) {
      this.LP = LP;
      this.G = LP.G;
      this.SH = SH;
      this.audio = audio;
      this.telemetry = new NetworkTelemetryTracker();
      this.world = createSimWorld();
      this.client = null;
      this.room = null;
      this.callbacks = null;
      this.predict = null;
      this.inputHandle = null;
      this.reconciler = null;
      this.connected = false;
      this.inRoom = false;
      this.myId = null;
      this.roomCode = null;
      this.hostId = null;
      this.pvp = true;
      this.players = /* @__PURE__ */ new Map();
      this.axeEntities = /* @__PURE__ */ new Map();
      this._fireSeq = 0;
      this._reloadQueued = false;
      this._grappleToggleQueued = false;
      this._probeAccum = 0;
      this._pingReportAccum = 0;
      this._reconnectingManual = false;
      this._smoothedEyeH = SIM_CONSTANTS.EYE_STAND;
      this._stepFootPhase = 0;
      this._tagV = LP.V(0, 0, 0);
      this.myName = localStorage.getItem("porteuse.mp.name") || `Joueur-${Math.floor(100 + Math.random() * 899)}`;
      const savedAddr = (localStorage.getItem("porteuse.mp.addr") || "").trim();
      const hostAddr = location.host && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(location.host) ? location.host : location.port ? `${location.hostname}:${location.port}` : "";
      this.serverAddr = hostAddr || savedAddr || "127.0.0.1:8765";
      this.modalOpen = false;
      this.serverInfo = null;
      this.group = new LP.Group();
      this.G.scene.add(this.group);
      this.installEngineHooks();
      this.buildUI();
      this.buildDiagnosticOverlay();
      this.installMobileAndNetworkLifecycle();
      this.fetchInfo();
    }
    // Compatibilité ascendante avec les propriétés lues par ShPerf / HUD
    get pingMs() {
      return this.telemetry.smoothedRttMs ?? this.telemetry.rttMs;
    }
    get lossPct() {
      return this.telemetry.lossPct;
    }
    isAuthoritativeActive() {
      return !!(this.inRoom && this.room && this.G.mode === "play");
    }
    deviceLabel(d) {
      return d === "phone" ? "T\xC9L" : d === "tablet" ? "TAB" : "PC";
    }
    /* ---------- Hooks propres sur la boucle moteur & caméra Three.js ---------- */
    installEngineHooks() {
      const G = this.G;
      const SH = this.SH;
      if (!G.__colyseusPlayerHooked && typeof G.player === "function") {
        G.__colyseusPlayerHooked = true;
        const origPlayer = G.player.bind(G);
        G.player = (dt) => {
          if (this.isAuthoritativeActive()) {
            this.stepLocalPredictedMovement(dt);
            return;
          }
          origPlayer(dt);
        };
      }
    }
    getSmoothedEyeHeight(dt) {
      const targetEye = this.G.crouch ? SIM_CONSTANTS.EYE_CROUCH : SIM_CONSTANTS.EYE_STAND;
      const k = 1 - Math.exp(-16 * Math.min(dt || 0.016, 0.1));
      this._smoothedEyeH += (targetEye - this._smoothedEyeH) * k;
      return this._smoothedEyeH;
    }
    /* ---------- Gestion cycle de vie Mobile (iOS/Android), Wi-Fi & Orientation ---------- */
    installMobileAndNetworkLifecycle() {
      const clearStuckInputs = () => {
        if (this.G?.keys) {
          for (const k of Object.keys(this.G.keys)) this.G.keys[k] = 0;
        }
        if (this.SH) {
          this.SH.shooting = false;
          this.SH.semiLock = false;
        }
        if (this.SH?.mobile) {
          this.SH.mobile.joyTouchId = null;
          this.SH.mobile.lookTouchId = null;
          this.SH.mobile.joyX = 0;
          this.SH.mobile.joyY = 0;
          if (this.SH.mobile.elKnob) {
            this.SH.mobile.elKnob.style.transform = "translate(0,0)";
          }
        }
      };
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          clearStuckInputs();
        } else {
          this.G.last = performance.now();
          try {
            this.audio?.ctx?.()?.resume?.();
          } catch {
          }
          this.handleForegroundResume();
        }
      });
      window.addEventListener("pageshow", () => {
        this.G.last = performance.now();
        this.handleForegroundResume();
      });
      window.addEventListener("pagehide", () => {
        clearStuckInputs();
      });
      window.addEventListener("offline", () => {
        clearStuckInputs();
        if (this.inRoom) {
          this.telemetry.connState = "R\xC9SEAU HORS LIGNE";
          this.showNetBanner("Wi-Fi coup\xE9 \u2014 en attente du r\xE9seau...", "warn");
        }
      });
      window.addEventListener("online", () => {
        if (this.inRoom || this.getSavedReconnection()) {
          this.showNetBanner("Wi-Fi d\xE9tect\xE9 \u2014 reprise de la session Colyseus...", "info");
          this.handleForegroundResume();
        }
      });
      if (navigator.connection && typeof navigator.connection.addEventListener === "function") {
        navigator.connection.addEventListener("change", () => {
          if (this.room) {
            this.telemetry.sendProbe(this.room);
          }
        });
      }
      const onViewportChange = () => {
        clearStuckInputs();
        try {
          this.G?.R?.resize?.();
          this.SH?.mobile?.applyOrientation?.();
        } catch {
        }
      };
      window.addEventListener("orientationchange", () => setTimeout(onViewportChange, 120));
      window.visualViewport?.addEventListener?.("resize", onViewportChange);
    }
    saveReconnectionToken(room) {
      if (!room?.reconnectionToken) return;
      try {
        sessionStorage.setItem(
          RECONN_STORAGE_KEY,
          JSON.stringify({
            token: room.reconnectionToken,
            addr: this.serverAddr,
            code: room.roomId,
            savedAt: Date.now()
          })
        );
      } catch {
      }
    }
    clearSavedReconnection() {
      try {
        sessionStorage.removeItem(RECONN_STORAGE_KEY);
      } catch {
      }
    }
    getSavedReconnection() {
      try {
        const raw = JSON.parse(sessionStorage.getItem(RECONN_STORAGE_KEY) || "null");
        if (!raw || !raw.token) return null;
        if (Date.now() - raw.savedAt > 43e3) {
          this.clearSavedReconnection();
          return null;
        }
        return raw;
      } catch {
        return null;
      }
    }
    async handleForegroundResume() {
      if (this._reconnectingManual) return;
      if (this.room && this.connected) {
        this.telemetry.sendProbe(this.room);
        return;
      }
      if (this.room?.reconnection?.isReconnecting) return;
      const saved = this.getSavedReconnection();
      if (!saved) return;
      this._reconnectingManual = true;
      this.telemetry.connState = "RECONNEXION...";
      this.showNetBanner(`Reconnexion \xE0 la partie ${saved.code}...`, "warn");
      try {
        const cli = this.createSdkClient(saved.addr);
        const room = await cli.reconnect(saved.token, GameRoomState);
        this.bindRoom(cli, room);
        this.showNetBanner(`Reconnect\xE9 \xE0 la partie ${room.roomId} !`, "ok", 2200);
      } catch {
        this.clearSavedReconnection();
        this.showNetBanner("Session expir\xE9e apr\xE8s mise en veille prolong\xE9e.", "err", 3500);
      } finally {
        this._reconnectingManual = false;
      }
    }
    /* ---------- Résolution intelligente d'état de l'overlay ---------- */
    checkExistingOverlay() {
      if (this.SH.perf?.elOverlay && this.SH.perf.elOverlay.style.display !== "none") {
        this.SH.perf.elOverlay.style.display = "none";
      }
    }
    /* ---------- Connexion SDK Officiel @colyseus/sdk 0.18 ---------- */
    getAddr() {
      const inp = document.getElementById("mp-addr");
      const v = (inp?.value || this.serverAddr || location.host || "127.0.0.1:8765").trim().replace(/^(https?|wss?):\/\//i, "").replace(/\/.*$/, "");
      this.serverAddr = v;
      try {
        localStorage.setItem("porteuse.mp.addr", v);
      } catch {
      }
      return v;
    }
    getName() {
      const inp = document.getElementById("mp-name");
      const v = (inp?.value || this.myName).trim().slice(0, 18) || "Joueur";
      this.myName = v;
      try {
        localStorage.setItem("porteuse.mp.name", v);
      } catch {
      }
      return v;
    }
    getHttpBase() {
      const proto = location.protocol === "https:" ? "https:" : "http:";
      return `${proto}//${this.getAddr()}`;
    }
    createSdkClient(addrOverride) {
      const proto = location.protocol === "https:" ? "https" : "http";
      const addr = addrOverride || this.getAddr();
      return new Client2(`${proto}://${addr}`);
    }
    async fetchInfo() {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 2500);
        const r = await fetch(`${this.getHttpBase()}/api/info`, { signal: ctrl.signal });
        clearTimeout(timer);
        const d = await r.json();
        if (d?.ok) {
          this.serverInfo = d;
          if (this.elLanInfo) {
            this.elLanInfo.innerHTML = `<b>Serveur Colyseus ${d.colyseusVersion || "0.18"} actif</b> \xB7 IP H\xF4te : <b>${d.ip}:${d.port}</b> (${d.players} j \xB7 ${d.tickRate} Hz)`;
          }
          return d;
        }
      } catch {
        if (this.elLanInfo) {
          this.elLanInfo.textContent = "Serveur Colyseus hors ligne \u2014 lance start_lan.bat (ou npm start) sur le PC h\xF4te.";
        }
      }
      return null;
    }
    async refreshRooms() {
      await this.fetchInfo();
      if (!this.elRooms) return;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 2500);
        const r = await fetch(`${this.getHttpBase()}/api/rooms`, { signal: ctrl.signal });
        clearTimeout(timer);
        const d = await r.json();
        if (!d?.rooms?.length) {
          this.elRooms.innerHTML = `<div class="mp-status">Aucune partie active. Clique sur \xAB Cr\xE9er une partie \xBB !</div>`;
          return;
        }
        this.elRooms.innerHTML = d.rooms.map(
          (rm) => `
        <div class="mp-room">
          <span><b>${rm.code}</b> \u2014 ${this.escapeHtml(rm.name)} (${rm.count}/${rm.maxClients || 12} j \xB7 ${rm.pvp ? "PvP" : "Coop"})</span>
          <button class="mp-btn" style="margin:0;padding:4px 10px;min-height:28px" data-join="${rm.code}">Rejoindre</button>
        </div>`
        ).join("");
        this.elRooms.querySelectorAll("[data-join]").forEach((b) => {
          b.onclick = () => this.joinRoom(b.dataset.join);
        });
      } catch {
        this.elRooms.innerHTML = `<div class="mp-status mp-err">Impossible de joindre ${this.escapeHtml(this.getAddr())}</div>`;
      }
    }
    async createRoom() {
      this.setMsg("Cr\xE9ation de la salle Colyseus 0.18...");
      this.telemetry.connState = "CONNEXION...";
      try {
        await this.leaveCurrentRoom(true);
        const cli = this.createSdkClient();
        const room = await cli.create(
          ROOM_TYPE,
          {
            name: this.getName(),
            roomName: `Partie de ${this.getName()}`,
            device: this.SH.device || "pc",
            pvp: true
          },
          GameRoomState
        );
        this.bindRoom(cli, room);
        this.setMsg(`Salle ${room.roomId} cr\xE9\xE9e ! Partage ce code sur le Wi-Fi.`);
      } catch (err) {
        this.telemetry.connState = "ERREUR";
        this.setMsg(`\xC9chec de cr\xE9ation : ${err?.message || "Serveur injoignable"}`, true);
      }
    }
    async joinRoom(code) {
      const cleanCode = String(code || "").trim().toUpperCase();
      if (cleanCode.length < 3) {
        this.setMsg("Entre un code de partie \xE0 4 caract\xE8res.", true);
        return;
      }
      this.setMsg(`Connexion \xE0 la salle ${cleanCode}...`);
      this.telemetry.connState = "CONNEXION...";
      try {
        await this.leaveCurrentRoom(true);
        const cli = this.createSdkClient();
        const room = await cli.joinById(
          cleanCode,
          {
            name: this.getName(),
            device: this.SH.device || "pc"
          },
          GameRoomState
        );
        this.bindRoom(cli, room);
        this.setMsg(`Connect\xE9 \xE0 la salle ${room.roomId} !`);
      } catch (err) {
        this.telemetry.connState = "ERREUR";
        this.setMsg(`Impossible de rejoindre ${cleanCode} : partie introuvable ou pleine.`, true);
      }
    }
    async leaveCurrentRoom(consented = true) {
      this.clearSavedReconnection();
      if (this.predict) {
        try {
          this.predict.dispose();
        } catch {
        }
        this.predict = null;
      }
      this.reconciler = null;
      this.inputHandle = null;
      this.callbacks = null;
      if (this.room) {
        const r = this.room;
        this.room = null;
        try {
          await r.leave(consented);
        } catch {
        }
      }
      this.connected = false;
      this.inRoom = false;
      this.roomCode = null;
      this.hostId = null;
      this.myId = null;
      this.SH.mpDead = false;
      this.world.collapsedSet.clear();
      this.clearRemotes();
      this.clearAxeEntities();
      this.telemetry.resetSession();
      this.telemetry.connState = "HORS LIGNE";
      if (this.elBtn) this.elBtn.textContent = "MULTIJOUEUR";
    }
    /* ---------- Liaison Room Colyseus + Netcode Predict/Reconciler ---------- */
    bindRoom(cli, room) {
      this.client = cli;
      this.room = room;
      this.connected = true;
      this.inRoom = true;
      this.myId = room.sessionId;
      this.roomCode = room.roomId;
      this.telemetry.resetSession();
      this.telemetry.connState = "CONNECT\xC9 (COLYSEUS 0.18)";
      this.telemetry.instrumentRoomSocket(room);
      this.saveReconnectionToken(room);
      if (room.reconnection) {
        room.reconnection.enabled = true;
        room.reconnection.maxRetries = 18;
        room.reconnection.minDelay = 300;
        room.reconnection.maxDelay = 3e3;
        room.reconnection.minUptime = 0;
      }
      this.predict = Predict2.get(room, {
        mode: "lerp",
        delay: SIM_CONSTANTS.INTERP_DELAY_MS,
        name: "valsourd-fps"
      });
      this.predict.attachAll("players", {
        mode: "lerp",
        delay: SIM_CONSTANTS.INTERP_DELAY_MS,
        fields: ["x", "y", "z"],
        snap: 8
      });
      this.predict.attachAll("players", {
        mode: "lerp",
        delay: SIM_CONSTANTS.INTERP_DELAY_MS,
        fields: ["yaw", "pitch"],
        angle: true
      });
      this.predict.attachAll("axes", {
        mode: "lerp",
        delay: 55,
        fields: ["x", "y", "z"],
        snap: 10
      });
      this.predict.attachAll("axes", {
        mode: "lerp",
        delay: 55,
        fields: ["yaw", "pitchRot"],
        angle: true
      });
      this.callbacks = Callbacks2.get(room);
      this.bindSchemaCallbacks(room, this.callbacks);
      this.bindRoomMessages(room);
      this.bindLifecycleEvents(room);
      room.send("client_ready", {});
      this.telemetry.sendProbe(room);
      this.showView("lobby");
      this.refreshLobbyUI();
    }
    bindSchemaCallbacks(room, cb) {
      cb.listen("code", (val) => {
        if (val) this.roomCode = val;
        this.refreshLobbyUI();
      });
      cb.listen("hostId", (val) => {
        this.hostId = val;
        this.refreshLobbyUI();
      });
      cb.listen("pvp", (val) => {
        this.pvp = !!val;
        this.refreshLobbyUI();
      });
      cb.listen("round", (val) => {
        if (val) this.SH.round = val;
      });
      cb.listen("roundTimeLeft", (val) => {
        if (typeof val === "number") this.SH.roundTime = val;
      });
      cb.onAdd("players", (player, sessionId) => {
        if (sessionId === this.myId) {
          this.attachLocalReconciler(room, player, cb);
        } else {
          this.createRemoteAvatar(sessionId, player, cb);
        }
        this.refreshLobbyUI();
      });
      cb.onRemove("players", (_player, sessionId) => {
        if (sessionId !== this.myId) {
          this.removeRemote(sessionId);
        }
        this.refreshLobbyUI();
      });
      cb.onAdd("axes", (axeState, ownerId) => {
        this.createOrUpdateAxeEntity(ownerId, axeState);
      });
      cb.onRemove("axes", (_axeState, ownerId) => {
        this.removeAxeEntity(ownerId);
      });
    }
    attachLocalReconciler(room, selfPlayer, cb) {
      this.G.p.set(selfPlayer.x, selfPlayer.y, selfPlayer.z);
      this.SH.playerY = selfPlayer.y;
      this.G.yaw = selfPlayer.yaw;
      this.G.pitch = selfPlayer.pitch || 0;
      this.SH.jumpY = 0;
      this.SH.vy = 0;
      this.inputHandle = room.input({ type: MoveInput, mode: "reliable" });
      this.reconciler = this.predict.reconciler(selfPlayer, {
        input: this.inputHandle,
        fields: PREDICTED_PLAYER_FIELDS,
        step: (ctx, st, cmd) => stepPlayer(ctx, st, cmd, this.world),
        smoothMs: 55,
        snap: 8,
        warnOnDivergence: 0.25
      });
      const syncLocalCombat = () => {
        this.SH.hp = selfPlayer.hp;
        this.SH.maxHp = selfPlayer.maxHp || 100;
        this.SH.mpDead = !selfPlayer.alive;
        const w = getWeaponByIndex(selfPlayer.wpn);
        if (w && this.SH.ammo?.[w.id]) {
          this.SH.ammo[w.id].mag = selfPlayer.mag;
          this.SH.ammo[w.id].res = selfPlayer.reserve;
        }
        if (selfPlayer.axeState === AXE_HELD && this.SH.axeState !== "held") {
          this.SH.axeState = "held";
          if (this.SH.curModel) this.SH.curModel.visible = true;
        } else if (selfPlayer.axeState !== AXE_HELD) {
          this.SH.axeState = selfPlayer.axeState === AXE_RETURNING ? "returning" : "flying";
        }
        this.SH.api?.updateHUD?.();
      };
      syncLocalCombat();
      cb.listen(selfPlayer, "hp", () => {
        syncLocalCombat();
        this.refreshLobbyUI();
      });
      cb.listen(selfPlayer, "alive", () => {
        syncLocalCombat();
        this.refreshLobbyUI();
      });
      cb.listen(selfPlayer, "mag", () => syncLocalCombat());
      cb.listen(selfPlayer, "reserve", () => syncLocalCombat());
      cb.listen(selfPlayer, "reloading", (isRel) => {
        if (!isRel && this.SH.reloading) {
          this.SH.reloading = false;
          this.SH.reloadT = 0;
        }
        syncLocalCombat();
      });
      cb.listen(selfPlayer, "axeState", () => syncLocalCombat());
      cb.listen(selfPlayer, "kills", () => this.refreshLobbyUI());
      cb.listen(selfPlayer, "deaths", () => this.refreshLobbyUI());
      cb.listen(selfPlayer, "ping", () => this.refreshLobbyUI());
      cb.listen(selfPlayer, "connected", () => this.refreshLobbyUI());
    }
    bindRoomMessages(room) {
      room.onMessage("world_sync", (m) => {
        this.world.collapsedSet.clear();
        if (Array.isArray(m?.collapsed)) {
          for (const idx of m.collapsed) {
            this.world.collapsedSet.add(idx);
            const col = this.G.L?.colliders?.[idx];
            if (col && !col.off?.()) {
              this.SH.destr?.collapseCollider?.(col, this.LP.V(0, -1, 0), "stone", "#8a847c", 3);
            }
          }
        }
      });
      room.onMessage("net_probe_ack", (m) => {
        this.telemetry.onProbeAck(m);
      });
      room.onMessage("game_start", (m) => {
        this.pvp = !!m.pvp;
        if (m.round) this.SH.round = m.round;
        if (m.timeLeft != null) this.SH.roundTime = m.timeLeft;
        this.SH.mpDead = false;
        this.SH.hp = 100;
        this.world.collapsedSet.clear();
        this.toggleModal(false);
        if (this.G.mode !== "play") {
          this.G.start?.(1);
        } else {
          this.SH.destr?.rebuildWorld?.(true);
        }
        const me = room.state?.players?.get(this.myId);
        if (me) {
          this.G.p.set(me.x, me.y, me.z);
          this.SH.playerY = me.y;
          this.G.yaw = me.yaw;
        }
        this.G.ui?.toast?.(`Partie ${m.code}`, this.pvp ? "Combat PvP Autoritaire lanc\xE9 !" : "Mode Coop lanc\xE9 !");
      });
      room.onMessage("round_reset", (m) => {
        this.world.collapsedSet.clear();
        this.SH.round = m.round || this.SH.round + 1;
        this.SH.roundTime = m.timeLeft ?? 60;
        this.SH.mpDead = false;
        this.SH.hp = this.SH.maxHp || 100;
        this.SH.api?.resetRound?.(this.SH.round);
      });
      room.onMessage("evt_fire", (m) => {
        if (m.id === this.myId) return;
        this.onRemoteFire(m);
      });
      room.onMessage("evt_collapse", (m) => {
        if (typeof m?.colliderIdx !== "number") return;
        this.world.collapsedSet.add(m.colliderIdx);
        const col = this.G.L?.colliders?.[m.colliderIdx];
        if (col && !col.off?.()) {
          this.SH.destr?.collapseCollider?.(
            col,
            this.LP.V(m.dx || 0, m.dy || -0.3, m.dz || -1),
            "stone",
            "#9a8f88",
            1
          );
        }
      });
      room.onMessage("evt_hit", (m) => {
        this.onPlayerHit(m);
      });
      room.onMessage("evt_kill", (m) => {
        this.SH.api?.addFeed?.(
          `${m.killerName} \u25CE ${m.victimName}${m.hs ? " (T\xCATE)" : ""}`,
          m.hs
        );
        if (m.killerId === this.myId) {
          this.SH.kills++;
          this.SH.score += m.hs ? 200 : 150;
          this.G.ui?.toast?.("\xC9limination !", `${m.victimName}${m.hs ? " (T\xEAte) +200" : " +150"}`);
        } else if (m.victimId === this.myId) {
          this.SH.mpDead = true;
          this.SH.hp = 0;
          this.SH.shooting = false;
          this.SH.dmgFlashT = 0.85;
          this.G.ui?.toast?.("\xC9limin\xE9 !", `${m.killerName} t'a eu \u2014 Respawn dans 2,6s`);
        }
        this.refreshLobbyUI();
      });
      room.onMessage("evt_respawn", (m) => {
        if (m.id === this.myId) {
          this.SH.mpDead = false;
          this.SH.hp = m.hp || 100;
          this.SH.jumpY = 0;
          this.SH.vy = 0;
          this.SH.grounded = true;
          this.G.p.set(m.x, m.y, m.z);
          this.SH.playerY = m.y;
          if (typeof m.yaw === "number") this.G.yaw = m.yaw;
          this.G.ui?.toast?.("Respawn", "De retour au combat !");
        }
      });
    }
    bindLifecycleEvents(room) {
      room.onDrop((_code, _reason) => {
        this.connected = false;
        this.telemetry.connState = "RECONNEXION AUTO...";
        this.showNetBanner("Connexion interrompue \u2014 reconnexion automatique Colyseus...", "warn");
      });
      room.onReconnect(() => {
        this.connected = true;
        this.telemetry.connState = "CONNECT\xC9 (COLYSEUS 0.18)";
        this.telemetry.instrumentRoomSocket(room);
        this.saveReconnectionToken(room);
        this.showNetBanner("Connexion r\xE9tablie !", "ok", 2200);
        this.refreshLobbyUI();
      });
      room.onError((code, message) => {
        this.setMsg(`Erreur r\xE9seau (${code}) : ${message || "inconnue"}`, true);
      });
      room.onLeave((code, _reason) => {
        const unexpected = code !== CloseCode2.CONSENTED && code !== CloseCode2.NORMAL_CLOSURE;
        if (unexpected) {
          this.showNetBanner("D\xE9connect\xE9 du serveur multijoueur.", "err", 4e3);
        }
        this.clearSavedReconnection();
        if (this.predict) {
          try {
            this.predict.dispose();
          } catch {
          }
          this.predict = null;
        }
        this.room = null;
        this.reconciler = null;
        this.inputHandle = null;
        this.connected = false;
        this.inRoom = false;
        this.roomCode = null;
        this.SH.mpDead = false;
        this.clearRemotes();
        this.clearAxeEntities();
        this.telemetry.connState = "HORS LIGNE";
        if (this.elBtn) this.elBtn.textContent = "MULTIJOUEUR";
        this.showView("menu");
      });
    }
    /* ============================================================================
     * 3. BOUCLE DE PRÉDICTION & COMMANDES D'ENTRÉE À PAS FIXE (50 Hz)
     * ============================================================================ */
    sampleLocalInput(outData) {
      const G = this.G;
      const SH = this.SH;
      const keys = G.keys || {};
      let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      let mz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
      const mob = SH.mobile;
      if (mob?.isTouch && (Math.abs(mob.joyX || 0) > 0.05 || Math.abs(mob.joyY || 0) > 0.05)) {
        mx = clamp(mob.joyX, -1, 1);
        mz = clamp(mob.joyY, -1, 1);
      }
      const len = Math.hypot(mx, mz);
      if (len > 1) {
        mx /= len;
        mz /= len;
      }
      const crouch = !!(G.crouchT || keys.ControlLeft);
      const mobileAutoSprint = !!(mob?.isTouch && len > 0.68);
      const sprint = !!(keys.ShiftLeft || mobileAutoSprint) && !crouch && len > 0.05;
      let buttons = 0;
      if (keys.Space) buttons |= BTN_JUMP;
      if (sprint) buttons |= BTN_SPRINT;
      if (crouch) buttons |= BTN_CROUCH;
      if (SH.ads) buttons |= BTN_ADS;
      if (SH.shooting) buttons |= BTN_SHOOT;
      if (this._reloadQueued) {
        buttons |= BTN_RELOAD;
        this._reloadQueued = false;
      }
      if (this._grappleToggleQueued) {
        buttons |= BTN_GRAPPLE;
        this._grappleToggleQueued = false;
      }
      outData.moveX = Math.fround(mx);
      outData.moveZ = Math.fround(mz);
      outData.yaw = Math.fround(wrapAngle(G.yaw));
      outData.pitch = Math.fround(clamp(G.pitch, -0.85, 1.05));
      outData.buttons = buttons;
      outData.wpn = clamp(SH.curIdx | 0, 0, WEAPONS.length - 1);
    }
    stepLocalPredictedMovement(dt) {
      if (!this.predict || !this.room) return;
      const tSim0 = performance.now();
      const dueSteps = this.predict.tick(tSim0);
      if (this.inputHandle && dueSteps > 0) {
        for (let i = 0; i < dueSteps; i++) {
          this.sampleLocalInput(this.inputHandle.data);
          this.inputHandle.send();
        }
      }
      const selfPlayer = this.room.state?.players?.get(this.myId);
      if (selfPlayer) {
        const px = this.predict.value(selfPlayer, "x");
        const py = this.predict.value(selfPlayer, "y");
        const pz = this.predict.value(selfPlayer, "z");
        if (Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz)) {
          this.G.p.set(px, py, pz);
          this.SH.playerY = py;
        }
        const simState = this.reconciler ? this.reconciler.state : selfPlayer;
        this.G.vel.set(simState.vx || 0, simState.vy || 0, simState.vz || 0);
        this.G.crouch = !!simState.crouch;
        this.SH.grounded = !!simState.grounded;
        this.SH.vy = simState.vy || 0;
        this.SH.jumpY = 0;
        const wasGrap = this.SH.grapActive;
        this.SH.grapActive = !!simState.grappling;
        if (this.SH.grapActive) {
          if (!this.SH.grapPoint) {
            this.SH.grapPoint = this.LP.V(simState.gx, simState.gy, simState.gz);
          } else {
            this.SH.grapPoint.set(simState.gx, simState.gy, simState.gz);
          }
          this.ensureLocalGrappleVisual(this.SH.grapPoint, !wasGrap);
        } else if (wasGrap) {
          if (this.SH.grapCable) this.SH.grapCable.visible = false;
          if (this.SH.grapHook) this.SH.grapHook.visible = false;
        }
        const horizSpeed = Math.hypot(this.G.vel.x, this.G.vel.z);
        if (this.G.lou) {
          this.G.lou.g.position.copy(this.G.p);
          this.G.lou.g.rotation.y = this.G.yaw + Math.PI;
          this.G.lou.speed = horizSpeed;
          this.G.lou.pose = this.G.crouch ? "crouch" : "stand";
        }
        if (this.SH.grounded && horizSpeed > 0.65) {
          this._stepFootPhase += dt * (horizSpeed > 3.2 ? 3.1 : 2.1);
          if (this._stepFootPhase >= 1) {
            this._stepFootPhase = 0;
            const surf = this.G.L?.surface?.(this.G.p.x, this.G.p.z) || "stone";
            this.G.A?.play?.(surf, { g: this.G.crouch ? 0.18 : 0.45, rate: 0.95 + Math.random() * 0.1 });
          }
        }
      }
      const simElapsed = performance.now() - tSim0;
      this.telemetry.clientSimMs = +(this.telemetry.clientSimMs * 0.85 + simElapsed * 0.15).toFixed(3);
    }
    ensureLocalGrappleVisual(hitPt, playLatchFx) {
      const { ee, d } = this.LP;
      if (!this.SH.grapCable) {
        this.SH.grapCable = ee((b) => {
          b.box(0, 0, 0, 0.024, 0.024, 1, d.plain, "#232a2c", { flat: 1, bev: 0 });
        });
        this.SH.grapCable.castShadow = false;
        this.SH.worldGroup.add(this.SH.grapCable);
      }
      if (!this.SH.grapHook) {
        this.SH.grapHook = ee((b) => {
          b.ball(0, 0, 0, 0.11, d.metal, "#d0a24a", { seg: 8, seg2: 6 });
          b.box(0, 0, 0, 0.28, 0.04, 0.04, d.metal, "#3a4040");
        });
        this.SH.grapHook.castShadow = false;
        this.SH.worldGroup.add(this.SH.grapHook);
      }
      this.SH.grapCable.visible = true;
      this.SH.grapHook.visible = true;
      this.SH.grapHook.position.copy(hitPt);
      if (playLatchFx) {
        this.audio?.grappleLatch?.();
        this.G.eff?.jet(8, 1, hitPt.x, hitPt.y, hitPt.z, {
          v: [0, 1.5, 0],
          a: 2.5,
          s: 0.05,
          vie: 0.3,
          g: 6,
          c: "#38e0ff"
        });
      }
    }
    /* ---------- Envoi d'intentions de combat (zéro résultat choisi par le client !) ---------- */
    queueGrappleToggle() {
      if (!this.isAuthoritativeActive()) return false;
      this._grappleToggleQueued = true;
      return true;
    }
    queueReload() {
      if (!this.isAuthoritativeActive()) return false;
      this._reloadQueued = true;
      try {
        this.room?.send("cmd_reload", {});
      } catch {
      }
      return true;
    }
    sendFireIntent(opts = {}) {
      if (!this.room || !this.inRoom) return false;
      const seq = ++this._fireSeq;
      try {
        this.room.send("cmd_fire", {
          seq,
          clientTs: Math.round(performance.now()),
          wpn: opts.wpn !== void 0 ? opts.wpn : this.SH.curIdx,
          yaw: wrapAngle(opts.yaw !== void 0 ? opts.yaw : this.G.yaw),
          pitch: clamp(opts.pitch !== void 0 ? opts.pitch : this.G.pitch, -0.85, 1.05),
          charge: opts.charge || 0,
          action: opts.action || "shot"
        });
      } catch {
      }
      return true;
    }
    // Conservés comme stubs de compatibilité au cas où un ancien appel externe existerait :
    // aucun dégât client n'est jamais envoyé, tout passe par sendFireIntent !
    checkPvpHit() {
      return false;
    }
    checkAxeMeleeHit() {
      return false;
    }
    checkAxeProjectileHit() {
      return null;
    }
    broadcastDestr() {
    }
    /* ============================================================================
     * 4 & 5. TRANSFORMATIONS 3D & ANIMATIONS DES JOUEURS DISTANTS + HACHES
     * ============================================================================ */
    createRemoteAvatar(id, playerSchema, cb) {
      if (this.players.has(id)) return this.players.get(id);
      const { ee, d, Group, LouClass } = this.LP;
      const g = new Group();
      let lou = null;
      if (LouClass) {
        try {
          lou = new LouClass(g);
          lou.show?.(true);
          lou.pose = "stand";
          g.scale.setScalar(1.65);
        } catch {
          lou = null;
        }
      }
      if (!lou) {
        const col = playerSchema.device === "phone" ? "#2d6a4f" : playerSchema.device === "tablet" ? "#2a567a" : "#2e3533";
        const body = ee((b) => {
          b.box(0, 1, 0, 0.46, 0.72, 0.28, d.cloth, col, { bev: 0.04 });
          b.ball(0, 1.62, 0, 0.19, d.skin, "#d2c6b0", { seg: 10, seg2: 8 });
        });
        g.add(body);
      }
      g.position.set(playerSchema.x, playerSchema.y, playerSchema.z);
      g.rotation.y = playerSchema.yaw + Math.PI;
      this.group.add(g);
      const cable = ee((b) => {
        b.box(0, 0, 0, 0.022, 0.022, 1, d.plain, "#38e0ff", { flat: 1, bev: 0, em: 1.2 });
      });
      cable.castShadow = false;
      cable.visible = false;
      this.group.add(cable);
      const tag = document.createElement("div");
      tag.className = "sh-rtag";
      tag.innerHTML = `<b></b><i><u></u></i>`;
      this.elTags.appendChild(tag);
      const rp = {
        id,
        schema: playerSchema,
        mesh: g,
        lou,
        cable,
        tag,
        labelEl: tag.querySelector("b"),
        fill: tag.querySelector("u"),
        lastX: playerSchema.x,
        lastZ: playerSchema.z,
        renderSpeed: 0
      };
      const refreshTag = () => {
        const offline = playerSchema.connected === false ? " \u26A1" : "";
        rp.labelEl.textContent = `${playerSchema.name} [${this.deviceLabel(playerSchema.device)}]${offline}`;
      };
      refreshTag();
      if (cb) {
        cb.listen(playerSchema, "name", () => {
          refreshTag();
          this.refreshLobbyUI();
        });
        cb.listen(playerSchema, "device", () => {
          refreshTag();
          this.refreshLobbyUI();
        });
        cb.listen(playerSchema, "connected", () => {
          refreshTag();
          this.refreshLobbyUI();
        });
        cb.listen(playerSchema, "kills", () => this.refreshLobbyUI());
        cb.listen(playerSchema, "deaths", () => this.refreshLobbyUI());
        cb.listen(playerSchema, "ping", () => this.refreshLobbyUI());
      }
      this.players.set(id, rp);
      return rp;
    }
    removeRemote(id) {
      const rp = this.players.get(id);
      if (!rp) return;
      this.group.remove(rp.mesh);
      if (rp.cable) this.group.remove(rp.cable);
      rp.tag?.remove();
      this.players.delete(id);
    }
    clearRemotes() {
      for (const id of [...this.players.keys()]) this.removeRemote(id);
    }
    createOrUpdateAxeEntity(ownerId, axeSchema) {
      if (this.axeEntities.has(ownerId)) return;
      const { ee, d, Group } = this.LP;
      const g = new Group();
      const mesh = ee((b) => {
        b.box(0, 0, 0, 0.05, 0.62, 0.06, d.wood, "#6e4c32", { bev: 0.01 });
        b.box(0, 0.2, 0.14, 0.03, 0.24, 0.24, d.metal, "#cfd6d8", { bev: 0.01 });
        b.box(0, 0.2, 0.25, 0.02, 0.32, 0.05, d.plain, "#d95b38", { em: 1.4 });
      });
      mesh.scale.setScalar(1.35);
      g.add(mesh);
      g.position.set(axeSchema.x, axeSchema.y, axeSchema.z);
      this.group.add(g);
      this.axeEntities.set(ownerId, { ownerId, schema: axeSchema, mesh: g });
    }
    removeAxeEntity(ownerId) {
      const ent = this.axeEntities.get(ownerId);
      if (!ent) return;
      this.group.remove(ent.mesh);
      this.axeEntities.delete(ownerId);
    }
    clearAxeEntities() {
      for (const id of [...this.axeEntities.keys()]) this.removeAxeEntity(id);
    }
    onRemoteFire(m) {
      const w = window.SH_WEAPONS?.[m.wpn] || window.SH_WEAPONS?.[0];
      const from = this.LP.V(m.ox, m.oy, m.oz);
      const dist = Math.max(1, Number(m.dist) || 28);
      const dir = this.LP.V(m.dx, m.dy, m.dz);
      const to = from.clone().addScaledVector(dir, dist);
      if (m.wpn === 3) {
        this.audio?.axeSwing?.();
      } else if (m.charge >= 0.3) {
        this.SH.api?.spawnTracer?.(from, to, "#ffffff", 0.045 + m.charge * 0.04);
        this.SH.api?.spawnTracer?.(from, to, w?.tracer || "#4cff7a", 0.12 + m.charge * 0.12);
        this.audio?.enemyShot?.(from.distanceTo(this.G.p));
      } else {
        this.SH.api?.spawnTracer?.(from, to, w?.tracer || "#4cff7a", m.wpn === 2 ? 0.035 : 0.024);
        this.audio?.enemyShot?.(from.distanceTo(this.G.p));
      }
      if (m.hitWorld && this.SH.destr && w) {
        this.SH.destr.impact(from, dir, dist + 1, w, m.charge || 0);
      }
    }
    onPlayerHit(m) {
      if (m.targetId === this.myId) {
        this.SH.hp = m.hp;
        this.SH.dmgFlashT = 0.28;
        this.SH.dmgArcT = 0.9;
        this.SH.dmgArcAngle = Math.atan2(m.fx - this.G.p.x, m.fz - this.G.p.z) - this.G.yaw;
        this.G.secoue = Math.max(this.G.secoue || 0, 0.38 * (this.G.opt?.fx || 1));
        this.audio?.playerHurt?.();
      } else if (m.fromId === this.myId) {
        this.SH.api?.triggerHitmarker?.(m.hs, m.hp <= 0);
        this.audio?.hit?.(m.hs, m.hp <= 0);
        if (typeof m.hx === "number") {
          const hitPt = this.LP.V(m.hx, m.hy, m.hz);
          this.spawnAuthoritativeDmgNum(hitPt, m.dmg, m.hs);
        }
      }
    }
    spawnAuthoritativeDmgNum(pos, val, hs) {
      if (!this.SH.els?.worldUI) return;
      const el = document.createElement("div");
      el.className = "sh-dmg-num" + (hs ? " hs" : "");
      el.textContent = hs ? `${Math.round(val)}!` : Math.round(val);
      this.SH.els.worldUI.appendChild(el);
      this.SH.dmgNums.push({ el, pos: pos.clone(), vy: 1.8, life: 0.72, max: 0.72 });
    }
    /** Boucle de rendu Three.js : interpolation des entités distantes + mise à jour télémétrie. */
    tick(dt) {
      const now2 = performance.now();
      if (this.predict && !this.isAuthoritativeActive()) {
        this.predict.tick(now2);
      }
      if (this.room && this.connected && !document.hidden) {
        this._probeAccum += dt;
        if (this._probeAccum >= 1.5) {
          this._probeAccum = 0;
          this.telemetry.sendProbe(this.room);
        }
        this._pingReportAccum += dt;
        if (this._pingReportAccum >= 2) {
          this._pingReportAccum = 0;
          const rtt = this.pingMs;
          if (rtt != null) {
            try {
              this.room.send("telemetry_ping", { rtt });
            } catch {
            }
          }
        }
      }
      const tv = this._tagV;
      for (const rp of this.players.values()) {
        const s = rp.schema;
        const ix = this.predict ? this.predict.value(s, "x") : s.x;
        const iy = this.predict ? this.predict.value(s, "y") : s.y;
        const iz = this.predict ? this.predict.value(s, "z") : s.z;
        const iyaw = this.predict ? this.predict.value(s, "yaw") : s.yaw;
        const instSpeed = dt > 1e-4 ? Math.hypot(ix - rp.lastX, iz - rp.lastZ) / dt : 0;
        rp.lastX = ix;
        rp.lastZ = iz;
        rp.renderSpeed += (Math.min(8, instSpeed) - rp.renderSpeed) * (1 - Math.exp(-14 * dt));
        rp.mesh.position.set(ix, iy, iz);
        rp.mesh.rotation.y = iyaw + Math.PI;
        rp.mesh.visible = !!s.alive;
        if (rp.lou && s.alive) {
          rp.lou.speed = rp.renderSpeed;
          rp.lou.pose = s.crouch ? "crouch" : "stand";
          rp.lou.update(dt, this.G.wind);
        }
        if (rp.cable) {
          if (s.alive && s.grappling) {
            const from = this.LP.V(ix, iy + 1.15, iz);
            const to = this.LP.V(s.gx, s.gy, s.gz);
            const vec = to.clone().sub(from);
            const len = Math.max(0.1, vec.length());
            rp.cable.visible = true;
            rp.cable.position.copy(from).addScaledVector(vec, 0.5);
            rp.cable.scale.set(1, 1, len);
            rp.cable.lookAt(to);
          } else {
            rp.cable.visible = false;
          }
        }
        tv.set(ix, iy + (s.crouch ? 1.85 : 2.35), iz).project(this.G.cam);
        const vis = s.alive && this.G.mode === "play" && tv.z < 1 && Math.abs(tv.x) < 1.1 && Math.abs(tv.y) < 1.1;
        rp.tag.style.display = vis ? "block" : "none";
        if (vis) {
          rp.tag.style.left = (tv.x * 0.5 + 0.5) * innerWidth + "px";
          rp.tag.style.top = (-tv.y * 0.5 + 0.5) * innerHeight + "px";
          rp.fill.style.width = clamp(s.hp / Math.max(1, s.maxHp || 100) * 100, 0, 100) + "%";
        }
      }
      for (const ent of this.axeEntities.values()) {
        const s = ent.schema;
        const ax = this.predict ? this.predict.value(s, "x") : s.x;
        const ay = this.predict ? this.predict.value(s, "y") : s.y;
        const az = this.predict ? this.predict.value(s, "z") : s.z;
        const ayaw = this.predict ? this.predict.value(s, "yaw") : s.yaw;
        const apitch = this.predict ? this.predict.value(s, "pitchRot") : s.pitchRot;
        ent.mesh.position.set(ax, ay, az);
        ent.mesh.rotation.order = "YXZ";
        ent.mesh.rotation.set(apitch, ayaw, 0);
        ent.mesh.visible = s.state !== AXE_HELD;
      }
      this.telemetry.recordFrame(
        now2,
        this.SH.perf?.cpuMs,
        this.SH.perf?.fps,
        this.SH.perf?.frameMs
      );
      this.telemetry.updateFromNetcode(this.room, this.inputHandle, this.reconciler);
      this.renderDiagnosticOverlay(now2);
    }
    /* ============================================================================
     * 6. INTERFACE UTILISATEUR LOBBY & OVERLAY DÉVELOPPEUR DE DIAGNOSTIC RÉSEAU
     * ============================================================================ */
    escapeHtml(str) {
      return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    buildUI() {
      const btn = document.createElement("button");
      btn.id = "sh-mp-btn";
      btn.textContent = "MULTIJOUEUR";
      btn.onclick = () => this.toggleModal(true);
      document.body.appendChild(btn);
      this.elBtn = btn;
      const netBanner = document.createElement("div");
      netBanner.id = "sh-net-banner";
      netBanner.style.cssText = "position:fixed;left:50%;top:56px;transform:translateX(-50%);z-index:88;padding:6px 16px;background:#0b1414ee;border:1.5px solid #e3b04b;border-radius:6px;color:#f0e7d0;font:700 12px Familjen,sans-serif;letter-spacing:.06em;pointer-events:none;display:none;box-shadow:0 6px 20px #000a";
      document.body.appendChild(netBanner);
      this.elNetBanner = netBanner;
      const wrap = document.createElement("div");
      wrap.id = "sh-mp-modal";
      wrap.innerHTML = `
      <div class="mp-sheet">
        <div class="mp-head">
          <h2>Multijoueur LAN \xB7 Colyseus 0.18</h2>
          <div style="display:flex;gap:8px;align-items:center">
            <button type="button" class="mp-btn out" id="mp-diag-toggle" style="margin:0;padding:4px 10px;min-height:26px;font-size:10px">Diag R\xE9seau (F3)</button>
            <span class="mp-dev" id="mp-my-dev">${this.deviceLabel(this.SH.device || "pc")}</span>
          </div>
        </div>

        <div id="mp-view-menu">
          <div class="mp-grid">
            <div class="mp-card">
              <h3>Profil & Serveur H\xF4te</h3>
              <label>Pseudo</label>
              <input id="mp-name" maxlength="18" value="${this.escapeHtml(this.myName)}">
              <label>Adresse IP : Port du serveur Colyseus</label>
              <input id="mp-addr" value="${this.escapeHtml(this.serverAddr)}" placeholder="192.168.1.58:8765">
              <div class="mp-row">
                <button class="mp-btn sig" id="mp-create">Cr\xE9er une partie</button>
                <button class="mp-btn out" id="mp-refresh">Actualiser</button>
              </div>
              <div class="mp-status" id="mp-lan-info">Recherche du serveur Colyseus LAN...</div>
            </div>

            <div class="mp-card">
              <h3>Rejoindre une partie</h3>
              <label>Code de connexion (4 caract\xE8res)</label>
              <input id="mp-code" maxlength="4" style="text-transform:uppercase;letter-spacing:.2em" placeholder="ABCD">
              <div class="mp-row">
                <button class="mp-btn" id="mp-join-code">Rejoindre par code</button>
              </div>
              <label>Parties Colyseus disponibles sur le Wi-Fi</label>
              <div class="mp-rooms" id="mp-rooms"><div class="mp-status">Clique sur Actualiser</div></div>
            </div>
          </div>
          <div class="mp-status" id="mp-msg"></div>
          <div class="mp-row" style="justify-content:flex-end;margin-top:12px">
            <button class="mp-btn out" id="mp-close">Fermer</button>
          </div>
        </div>

        <div id="mp-view-lobby" style="display:none">
          <div class="mp-card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
              <div>
                <div style="font:700 11px Familjen;letter-spacing:.14em;text-transform:uppercase;color:#12201faa">Code de connexion</div>
                <div class="mp-code-big" id="mp-lobby-code">----</div>
              </div>
              <div style="text-align:right">
                <div class="mp-status" id="mp-lobby-ip" style="margin:0;font-weight:700"></div>
                <div class="mp-row" style="justify-content:flex-end">
                  <button class="mp-btn out" id="mp-copy-url" style="padding:6px 12px;min-height:34px">Copier lien Wi-Fi</button>
                  <button class="mp-btn out" id="mp-toggle-pvp" style="padding:6px 12px;min-height:34px">Mode : PvP</button>
                </div>
              </div>
            </div>
            <label>Joueurs connect\xE9s (\xC9tat synchronis\xE9 Colyseus Schema)</label>
            <div class="mp-plist" id="mp-plist"></div>
            <div class="mp-row" style="justify-content:space-between;margin-top:16px">
              <button class="mp-btn out" id="mp-leave">Quitter la salle</button>
              <button class="mp-btn sig" id="mp-start">Lancer la partie</button>
            </div>
          </div>
        </div>
      </div>
    `;
      document.body.appendChild(wrap);
      this.elModal = wrap;
      this.elMenu = document.getElementById("mp-view-menu");
      this.elLobby = document.getElementById("mp-view-lobby");
      this.elMsg = document.getElementById("mp-msg");
      this.elRooms = document.getElementById("mp-rooms");
      this.elPlist = document.getElementById("mp-plist");
      this.elLanInfo = document.getElementById("mp-lan-info");
      this.elLobbyCode = document.getElementById("mp-lobby-code");
      this.elLobbyIp = document.getElementById("mp-lobby-ip");
      this.elPvpBtn = document.getElementById("mp-toggle-pvp");
      document.getElementById("mp-close").onclick = () => this.toggleModal(false);
      document.getElementById("mp-refresh").onclick = () => this.refreshRooms();
      document.getElementById("mp-create").onclick = () => this.createRoom();
      document.getElementById("mp-diag-toggle").onclick = () => this.toggleDiagOverlay();
      document.getElementById("mp-join-code").onclick = () => {
        const code = (document.getElementById("mp-code").value || "").trim().toUpperCase();
        this.joinRoom(code);
      };
      document.getElementById("mp-copy-url").onclick = () => {
        const url = this.serverInfo ? `http://${this.serverInfo.ip}:${this.serverInfo.port}/LaPorteuse.html` : `${this.getHttpBase()}/LaPorteuse.html`;
        navigator.clipboard?.writeText?.(url).then(
          () => this.G.ui?.toast?.("Lien Wi-Fi copi\xE9", url),
          () => this.G.ui?.toast?.("Adresse Wi-Fi", url)
        );
      };
      document.getElementById("mp-leave").onclick = async () => {
        await this.leaveCurrentRoom(true);
        this.showView("menu");
      };
      document.getElementById("mp-toggle-pvp").onclick = () => {
        if (!this.room || this.hostId !== this.myId) return;
        this.room.send("set_pvp", { pvp: !this.pvp });
      };
      document.getElementById("mp-start").onclick = () => {
        if (this.room && this.hostId === this.myId) {
          this.room.send("start_game", {});
        } else {
          this.toggleModal(false);
          if (this.G.mode !== "play") this.G.start?.(1);
        }
      };
      const tagContainer = document.createElement("div");
      tagContainer.id = "sh-rtags";
      document.body.appendChild(tagContainer);
      this.elTags = tagContainer;
    }
    buildDiagnosticOverlay() {
      this._lastDiagRender = 0;
      setTimeout(() => {
        const chip = document.getElementById("sh-net-chip");
        if (chip) {
          chip.style.pointerEvents = "auto";
          chip.style.cursor = "pointer";
          chip.title = "Cliquer ou F3 pour ouvrir le diagnostic d\xE9veloppeur R\xE9seau & Rendu";
          chip.addEventListener("click", (e) => {
            e.stopPropagation();
            this.toggleDiagOverlay();
          });
        }
      }, 50);
      const panel = document.createElement("div");
      panel.id = "sh-net-diag";
      panel.style.cssText = "position:fixed;left:max(14px,env(safe-area-inset-left));top:max(68px,calc(env(safe-area-inset-top) + 54px));z-index:84;min-width:296px;max-width:345px;padding:10px 13px;background:rgba(9,17,17,0.92);border:1px solid rgba(240,231,208,0.34);border-left:3.5px solid #4cff7a;border-radius:6px;color:#f0e7d0;font:600 11px/1.52 Consolas,'Courier New',monospace;pointer-events:none;box-shadow:0 10px 28px rgba(0,0,0,0.65);display:none;backdrop-filter:blur(4px)";
      panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(240,231,208,0.18);padding-bottom:4px;margin-bottom:5px">
        <span style="font-weight:700;color:#4cff7a;letter-spacing:.06em">DIAGNOSTIC COLYSEUS 0.18</span>
        <span id="nd-state" style="font-size:10px;padding:1px 6px;border-radius:3px;background:#182a28">HORS LIGNE</span>
      </div>
      <div id="nd-verdict" style="padding:3px 7px;margin-bottom:6px;border-radius:3px;background:#132820;color:#9ef7b8;font-size:10.5px;font-weight:700">
        [NOMINAL] Initialisation...
      </div>
      <div style="color:#e3b04b;font-size:10px;letter-spacing:.08em;text-transform:uppercase">Rendu Graphique Three.js</div>
      <div>FPS : <b id="nd-fps">--</b> \xB7 Frame : <b id="nd-ft">-- ms</b> (p95 <b id="nd-p95">-- ms</b>)</div>
      <div>CPU Rendu : <b id="nd-cpu">-- ms</b> \xB7 \xC9chelle : <b id="nd-scale">100%</b></div>
      <div style="color:#38e0ff;font-size:10px;letter-spacing:.08em;text-transform:uppercase;margin-top:5px">R\xE9seau & Simulation Autoritaire</div>
      <div>Ping RTT : <b id="nd-rtt">--</b> \xB7 Jitter : <b id="nd-jit">0.0 ms</b> \xB7 Perte : <b id="nd-loss">0.0%</b></div>
      <div>Tick Serveur : <b id="nd-tick">50 Hz</b> \xB7 Patchs : <b id="nd-patch">25 Hz</b></div>
      <div>Sim Serveur : <b id="nd-ssim">0.00 ms</b> \xB7 Sim Client : <b id="nd-csim">0.00 ms</b></div>
      <div>Inputs Ack : <b id="nd-ack">0/0</b> (attente <b id="nd-pend">0</b>) \xB7 Drift : <b id="nd-drift">0.000</b> (<b id="nd-dverd">SYNCHRO</b>)</div>
      <div>Messages TX/RX : <b id="nd-msgs">0 / 0</b> (<b id="nd-mps">0 / 0</b> msg/s)</div>
      <div>Taille Moy/Dern : <b id="nd-sz">0 / 0 o</b> \xB7 D\xE9bit : <b id="nd-bw">0.0 / 0.0 Ko/s</b></div>
    `;
      document.body.appendChild(panel);
      this.elDiag = panel;
    }
    isDiagVisible() {
      return !!(this.SH.perf?.cfg?.showPerf || this._forceDiagOpen);
    }
    toggleDiagOverlay(force) {
      if (this.SH.perf?.cfg) {
        const next = force !== void 0 ? force : !this.SH.perf.cfg.showPerf;
        this.SH.perf.cfg.showPerf = next;
        this.SH.perf.save?.();
        if (this.SH.perf.elOverlay) {
          this.SH.perf.elOverlay.style.display = "none";
        }
        const chk = document.getElementById("pf-ov");
        if (chk) chk.checked = next;
      } else {
        this._forceDiagOpen = force !== void 0 ? force : !this._forceDiagOpen;
      }
      this.renderDiagnosticOverlay(performance.now(), true);
    }
    renderDiagnosticOverlay(now2, immediate = false) {
      if (!this.elDiag) return;
      if (this.SH.perf?.elOverlay && this.SH.perf.elOverlay.style.display !== "none") {
        this.SH.perf.elOverlay.style.display = "none";
      }
      const visible = this.isDiagVisible();
      this.elDiag.style.display = visible ? "block" : "none";
      if (!visible) return;
      if (!immediate && now2 - this._lastDiagRender < 220) return;
      this._lastDiagRender = now2;
      const t2 = this.telemetry;
      const verdict = t2.computeDiagnosticVerdict(this.inRoom);
      const $ = (id) => document.getElementById(id);
      const stEl = $("nd-state");
      if (stEl) {
        stEl.textContent = this.inRoom && this.roomCode ? `${t2.connState} [${this.roomCode}]` : t2.connState;
        stEl.style.color = this.connected ? "#4cff7a" : this.inRoom ? "#ffd060" : "#d6ccb2";
      }
      const vEl = $("nd-verdict");
      if (vEl) {
        vEl.textContent = `[${verdict.tag}] ${verdict.text}`;
        vEl.style.background = verdict.level === "err" ? "#3a1210" : verdict.level === "warn" ? "#33260e" : "#122b20";
        vEl.style.color = verdict.level === "err" ? "#ff8b78" : verdict.level === "warn" ? "#ffd875" : "#8ef7b0";
      }
      if ($("nd-fps")) $("nd-fps").textContent = `${t2.fps}`;
      if ($("nd-ft")) $("nd-ft").textContent = `${t2.frameMs.toFixed(1)} ms`;
      if ($("nd-p95")) $("nd-p95").textContent = `${t2.frameP95Ms.toFixed(1)} ms`;
      if ($("nd-cpu")) $("nd-cpu").textContent = `${t2.cpuRenderMs.toFixed(2)} ms`;
      if ($("nd-scale")) {
        const sc = Math.round((this.SH.perf?.dynScale || this.G.R?.scale || 1) * 100);
        $("nd-scale").textContent = `${sc}%`;
      }
      const rttVal = this.pingMs;
      if ($("nd-rtt")) $("nd-rtt").textContent = rttVal != null ? `${rttVal} ms` : "--";
      if ($("nd-jit")) $("nd-jit").textContent = `${t2.jitterMs.toFixed(1)} ms`;
      if ($("nd-loss")) $("nd-loss").textContent = `${t2.lossPct.toFixed(1)}%`;
      if ($("nd-tick")) $("nd-tick").textContent = `${t2.serverTickRate} Hz`;
      if ($("nd-patch")) $("nd-patch").textContent = `${t2.serverPatchRate} Hz`;
      if ($("nd-ssim")) $("nd-ssim").textContent = `${t2.serverSimMs.toFixed(2)} ms`;
      if ($("nd-csim")) $("nd-csim").textContent = `${t2.clientSimMs.toFixed(2)} ms`;
      if ($("nd-ack")) $("nd-ack").textContent = `${t2.ackedInputs}/${t2.sentInputs}`;
      if ($("nd-pend")) $("nd-pend").textContent = `${t2.pendingInputs}`;
      if ($("nd-drift")) $("nd-drift").textContent = `${t2.driftEma.toFixed(3)}m`;
      if ($("nd-dverd")) $("nd-dverd").textContent = t2.driftVerdict;
      if ($("nd-msgs")) $("nd-msgs").textContent = `${t2.txMsgsTotal}\u2191 / ${t2.rxMsgsTotal}\u2193`;
      if ($("nd-mps")) $("nd-mps").textContent = `${t2.txMsgPerSec}\u2191 / ${t2.rxMsgPerSec}\u2193`;
      if ($("nd-sz")) $("nd-sz").textContent = `${t2.avgRxBytes}o moy (${t2.lastRxBytes}o)`;
      if ($("nd-bw")) $("nd-bw").textContent = `${t2.txKBps}\u2191 / ${t2.rxKBps}\u2193 Ko/s`;
    }
    showNetBanner(text, level = "info", autoHideMs = 0) {
      if (!this.elNetBanner) return;
      clearTimeout(this._bannerTimer);
      this.elNetBanner.textContent = text;
      this.elNetBanner.style.borderColor = level === "err" ? "#ff3b1f" : level === "ok" ? "#4cff7a" : "#e3b04b";
      this.elNetBanner.style.display = "block";
      if (autoHideMs > 0) {
        this._bannerTimer = setTimeout(() => {
          if (this.elNetBanner) this.elNetBanner.style.display = "none";
        }, autoHideMs);
      }
    }
    setMsg(txt, err = false) {
      if (!this.elMsg) return;
      this.elMsg.textContent = txt || "";
      this.elMsg.className = "mp-status" + (err ? " mp-err" : "");
    }
    showView(v) {
      if (this.elMenu) this.elMenu.style.display = v === "menu" ? "block" : "none";
      if (this.elLobby) this.elLobby.style.display = v === "lobby" ? "block" : "none";
    }
    toggleModal(open) {
      this.modalOpen = open ?? !this.modalOpen;
      this.SH.mpModalOpen = this.modalOpen;
      this.elModal.classList.toggle("on", this.modalOpen);
      const devBadge = document.getElementById("mp-my-dev");
      if (devBadge) devBadge.textContent = this.deviceLabel(this.SH.device || "pc");
      if (this.modalOpen) {
        document.exitPointerLock?.();
        if (this.G.mode === "play") this.G.mode = "note";
        if (this.inRoom && this.room) {
          this.showView("lobby");
          this.refreshLobbyUI();
        } else {
          this.showView("menu");
          this.refreshRooms();
        }
      } else if (this.G.mode === "note" && !this.SH.arsenalOpen && !this.SH.perfModalOpen) {
        this.G.mode = "play";
        if (this.SH.device === "pc") this.G.lock?.();
      }
    }
    refreshLobbyUI() {
      if (!this.room || !this.room.state) return;
      const st = this.room.state;
      const code = st.code || this.room.roomId || "----";
      this.roomCode = code;
      this.hostId = st.hostId;
      this.pvp = !!st.pvp;
      const playersArr = [];
      for (const [sid, p] of st.players.entries()) {
        playersArr.push({
          id: sid,
          name: p.name,
          device: p.device,
          connected: p.connected,
          kills: p.kills,
          deaths: p.deaths,
          ping: p.ping
        });
      }
      if (this.elBtn) {
        this.elBtn.textContent = `SALLE ${code} (${playersArr.length})`;
      }
      if (this.elLobbyCode) this.elLobbyCode.textContent = code;
      if (this.elLobbyIp) {
        this.elLobbyIp.textContent = this.serverInfo ? `Wi-Fi Mobile / PC : http://${this.serverInfo.ip}:${this.serverInfo.port}/LaPorteuse.html` : `Serveur : ${this.serverAddr}`;
      }
      if (this.elPvpBtn) {
        this.elPvpBtn.textContent = `Mode : ${this.pvp ? "PvP (D\xE9g\xE2ts ON)" : "Coop (D\xE9g\xE2ts OFF)"}`;
        this.elPvpBtn.disabled = this.hostId !== this.myId;
      }
      const startBtn = document.getElementById("mp-start");
      if (startBtn) {
        startBtn.textContent = this.hostId === this.myId ? "Lancer la partie" : "Entrer dans Valsourd";
      }
      if (this.elPlist) {
        this.elPlist.innerHTML = playersArr.map(
          (p) => `
        <div class="mp-pitem ${p.id === this.hostId ? "host" : ""}">
          <span>
            ${this.escapeHtml(p.name)}
            ${p.id === this.hostId ? "\u2605" : ""}
            ${p.id === this.myId ? "(toi)" : ""}
            ${p.connected === false ? '<em style="color:#b02010"> (reconnexion...)</em>' : ""}
          </span>
          <span>
            <span class="mp-badge ${this.escapeHtml(p.device)}">${this.deviceLabel(p.device)}</span>
            ${p.ping ? `${p.ping}ms \xB7 ` : ""}${p.kills || 0}K / ${p.deaths || 0}M
          </span>
        </div>`
        ).join("");
      }
    }
  };
  window.ShMultiplayer = ShColyseusMultiplayer;
  window.__LP_COLYSEUS_SDK = {
    Client: Client2,
    Callbacks: Callbacks2,
    Predict: Predict2,
    CloseCode: CloseCode2,
    MoveInput,
    GameRoomState,
    SIM_CONSTANTS
  };
})();
