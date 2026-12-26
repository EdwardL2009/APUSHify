import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../lib/utils';
import { useCalmMode } from '../lib/preferences';
import {
  DEFAULT_LOOK,
  getLookName,
  normalizeLook,
  type MarloLook,
} from '../lib/wardrobe';

export type MarloState = 'idle' | 'happy' | 'thinking' | 'encouraging';

/* ------------------------------------------------------------------ */
/* Palette                                                             */
/* ------------------------------------------------------------------ */

const TAUPE = '#B9A7A0';
const TAUPE_DARK = '#A6928B';
const TAUPE_LIGHT = '#D4C4BD';
const CREAM = '#F4E8DB';
const INK = '#2E2521';
const MOUTH = '#5A3733';
const TONGUE = '#E99B95';
const BLUSH = '#E8A9A1';

/** Sleeve color for each shirt. Bare arms use Marlo's fur color. */
const SHIRT_ARM_COLORS: Record<string, string> = {
  'shirt-cedar-poncho': '#A85F48',
  'shirt-printer-apron': '#EDE3D2',
  'shirt-continental-coat': '#33435E',
  'shirt-buttoned-vest': '#EDE4D4',
  'shirt-tweed-jacket': '#7B6352',
  'shirt-denim-overalls': '#8FA3B5',
  'shirt-trench-coat': '#B79B7B',
  'shirt-denim-jacket': '#5B7A9A',
  'shirt-maroon-hoodie': '#7A2E3A',
};

/**
 * Each piece keeps its own drawing. Hats and shirts reuse the art keys from
 * the old period sets, so every piece stays unique.
 */
const HAT_ART: Record<string, string> = {
  'hat-woven-headband': 'cedar-trader',
  'hat-wide-brim': 'colonial-printer',
  'hat-tricorn': 'continental-courier',
  'hat-flat-cap': 'reform-printer',
  'hat-kepi': 'reconstruction-teacher',
  'hat-engineer-cap': 'railroad-engineer',
  'hat-press-fedora': 'muckraker',
  'hat-knit-cap': 'freedom-rider',
  'hat-headphones': 'digital-scholar',
};

const SHIRT_ART: Record<string, string> = {
  'shirt-cedar-poncho': 'cedar-trader',
  'shirt-printer-apron': 'colonial-printer',
  'shirt-continental-coat': 'continental-courier',
  'shirt-buttoned-vest': 'reform-printer',
  'shirt-tweed-jacket': 'reconstruction-teacher',
  'shirt-denim-overalls': 'railroad-engineer',
  'shirt-trench-coat': 'muckraker',
  'shirt-denim-jacket': 'freedom-rider',
  'shirt-maroon-hoodie': 'digital-scholar',
};

const STATE_LABEL: Record<MarloState, string> = {
  idle: 'standing calmly',
  happy: 'smiling happily',
  thinking: 'thinking with a paw on the chin',
  encouraging: 'cheering you on with a raised paw',
};

/* ------------------------------------------------------------------ */
/* Clothing pieces                                                     */
/* ------------------------------------------------------------------ */

function Shirt({ id }: { id: string }) {
  switch (id) {
    case 'cedar-trader':
      return (
        <g>
          <path d="M54 128 Q100 116 146 128 L158 178 Q100 196 42 178 Z" fill="#B46A52" />
          <path
            d="M46 170 Q100 188 154 170"
            fill="none"
            stroke="#F4E8DB"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.88"
          />
          <path
            d="M50 181 Q100 198 150 181"
            fill="none"
            stroke="#8C4A3C"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.7"
          />
          <path
            d="M75 172 l4.5 4.5 l-4.5 4.5 l-4.5 -4.5 Z M125 172 l4.5 4.5 l-4.5 4.5 l-4.5 -4.5 Z"
            fill="#F4E8DB"
            opacity="0.9"
          />
        </g>
      );

    case 'colonial-printer':
      return (
        <g>
          <path d="M60 131 Q100 120 140 131 L146 188 Q100 198 54 188 Z" fill="#EDE3D2" />
          <path d="M73 137 Q100 130 127 137 L130 190 Q100 198 70 190 Z" fill="#7B5C48" />
          <path d="M86 160 H114 V178 H86 Z" fill="none" stroke="#A88970" strokeWidth="2" />
          <path d="M100 152 V164" stroke="#D9C7B2" strokeWidth="2" strokeLinecap="round" />
          <circle cx="100" cy="153" r="2.2" fill="#D9B36C" />
        </g>
      );

    case 'continental-courier':
      return (
        <g>
          <path d="M58 130 Q100 119 142 130 L148 188 Q100 198 52 188 Z" fill="#33435E" />
          <path d="M100 146 L76 136 L85 171 L100 157 Z" fill="#E7D5AE" />
          <path d="M100 146 L124 136 L115 171 L100 157 Z" fill="#E7D5AE" />
          <path d="M100 157 V190" stroke="#26334A" strokeWidth="2.5" />
          <circle cx="100" cy="162" r="2.6" fill="#D9B36C" />
          <circle cx="100" cy="173" r="2.6" fill="#D9B36C" />
          <circle cx="100" cy="184" r="2.6" fill="#D9B36C" />
        </g>
      );

    case 'reform-printer':
      return (
        <g>
          <path d="M60 131 Q100 120 140 131 L146 188 Q100 198 54 188 Z" fill="#EDE4D4" />
          <path d="M58 133 Q80 125 96 134 L94 191 Q72 195 53 187 Z" fill="#6F5A45" />
          <path d="M142 133 Q120 125 104 134 L106 191 Q128 195 147 187 Z" fill="#6F5A45" />
          <circle cx="88" cy="162" r="2.3" fill="#D9B36C" />
          <circle cx="88" cy="176" r="2.3" fill="#D9B36C" />
          <circle cx="112" cy="162" r="2.3" fill="#D9B36C" />
          <circle cx="112" cy="176" r="2.3" fill="#D9B36C" />
        </g>
      );

    case 'reconstruction-teacher':
      return (
        <g>
          <path d="M58 130 Q100 119 142 130 L148 188 Q100 198 52 188 Z" fill="#7B6352" />
          <path d="M82 137 H118 L120 191 Q100 196 80 191 Z" fill="#46566E" />
          <path
            d="M92 151 L100 160 L108 151"
            fill="none"
            stroke="#EDE4D4"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="100" cy="166" r="2.5" fill="#D9B36C" />
          <circle cx="100" cy="177" r="2.5" fill="#D9B36C" />
          <circle cx="100" cy="188" r="2.5" fill="#D9B36C" />
        </g>
      );

    case 'railroad-engineer':
      return (
        <g>
          <path d="M60 131 Q100 120 140 131 L146 188 Q100 198 54 188 Z" fill="#8FA3B5" />
          <path d="M82 148 L78 130" stroke="#3F5670" strokeWidth="8" strokeLinecap="round" />
          <path d="M118 148 L122 130" stroke="#3F5670" strokeWidth="8" strokeLinecap="round" />
          <path d="M76 144 Q100 138 124 144 L127 190 Q100 198 73 190 Z" fill="#3F5670" />
          <circle cx="83" cy="152" r="2.5" fill="#D9B36C" />
          <circle cx="117" cy="152" r="2.5" fill="#D9B36C" />
          <path
            d="M89 164 H111 V179 Q100 184 89 179 Z"
            fill="none"
            stroke="#7C93AD"
            strokeWidth="2"
          />
          <path d="M80 150 Q100 160 120 150 L100 172 Z" fill="#7A2E3A" opacity="0.95" />
          <path
            d="M80 150 Q100 160 120 150"
            fill="none"
            stroke="#9C4351"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      );

    case 'muckraker':
      return (
        <g>
          <path d="M59 130 Q100 119 141 130 L148 188 Q100 198 52 188 Z" fill="#B79B7B" />
          <path d="M100 148 L77 136 L86 173 L100 158 Z" fill="#9E8264" />
          <path d="M100 148 L123 136 L114 173 L100 158 Z" fill="#9E8264" />
          <circle cx="88" cy="164" r="2.2" fill="#6E573F" />
          <circle cx="112" cy="164" r="2.2" fill="#6E573F" />
          <rect x="54" y="174" width="92" height="9" rx="2" fill="#8F7356" />
          <rect
            x="91"
            y="171"
            width="18"
            height="15"
            rx="3"
            fill="none"
            stroke="#D9B36C"
            strokeWidth="3"
          />
        </g>
      );

    case 'freedom-rider':
      return (
        <g>
          <path d="M59 130 Q100 119 141 130 L147 188 Q100 198 53 188 Z" fill="#5B7A9A" />
          <path d="M100 140 L80 132 L86 169 L100 155 Z" fill="#4D6C8B" />
          <path d="M100 140 L120 132 L114 169 L100 155 Z" fill="#4D6C8B" />
          <path d="M83 141 L100 160 L117 141 Q100 147 83 141 Z" fill="#F4E8DB" />
          <rect
            x="66"
            y="158"
            width="18"
            height="17"
            rx="3"
            fill="#527190"
            stroke="#7D9AB6"
            strokeWidth="1.6"
          />
          <rect
            x="116"
            y="158"
            width="18"
            height="17"
            rx="3"
            fill="#527190"
            stroke="#7D9AB6"
            strokeWidth="1.6"
          />
          <path d="M66 161 H84 M116 161 H134" stroke="#7D9AB6" strokeWidth="1.6" />
          <circle cx="100" cy="164" r="2.4" fill="#D9B36C" />
          <circle cx="100" cy="175" r="2.4" fill="#D9B36C" />
          <circle cx="100" cy="186" r="2.4" fill="#D9B36C" />
          <circle cx="85" cy="148" r="4" fill="#7A2E3A" stroke="#F4E8DB" strokeWidth="1.5" />
        </g>
      );

    case 'digital-scholar':
      return (
        <g>
          <path d="M58 130 Q100 119 142 130 L148 188 Q100 198 52 188 Z" fill="#7A2E3A" />
          <path
            d="M94 149 V165 M106 149 V165"
            stroke="#F4E8DB"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="94" cy="167" r="2" fill="#F4E8DB" />
          <circle cx="106" cy="167" r="2" fill="#F4E8DB" />
          <path d="M78 175 Q100 167 122 175 L122 188 Q100 197 78 188 Z" fill="#652631" />
        </g>
      );

    default:
      return null;
  }
}

function Headwear({ id }: { id: string }) {
  switch (id) {
    case 'cedar-trader':
      return (
        <g>
          <path
            d="M51 67 Q100 55 149 67"
            fill="none"
            stroke="#8C4A3C"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <circle cx="67" cy="62.5" r="2.2" fill={CREAM} />
          <circle cx="81" cy="59.8" r="2.2" fill={CREAM} />
          <circle cx="119" cy="59.8" r="2.2" fill={CREAM} />
          <circle cx="133" cy="62.5" r="2.2" fill={CREAM} />
          <g transform="rotate(20 146 50)">
            <path
              d="M146 52 Q146 26 166 18 Q164 40 146 52 Z"
              fill="#E7C27A"
              stroke="#C29A54"
              strokeWidth="1.5"
            />
            <path d="M148 49 Q153 36 161 24" fill="none" stroke="#B48545" strokeWidth="1.6" />
          </g>
        </g>
      );

    case 'colonial-printer':
      return (
        <g>
          <ellipse cx="100" cy="59" rx="61" ry="14" fill="#3B302C" />
          <path d="M72 59 Q72 28 100 26 Q128 28 128 59 Z" fill="#443630" />
          <rect x="72" y="48" width="56" height="8" fill="#7A2E3A" />
          <rect
            x="94"
            y="46.5"
            width="12"
            height="11"
            rx="2"
            fill="none"
            stroke="#E7C27A"
            strokeWidth="2.2"
          />
        </g>
      );

    case 'continental-courier':
      return (
        <g>
          <path d="M72 54 Q74 34 100 32 Q126 34 128 54 Z" fill="#2F3B52" />
          <path
            d="M34 58 Q66 74 100 74 Q134 74 166 58 Q142 46 100 46 Q58 46 34 58 Z"
            fill="#2F3B52"
          />
          <path
            d="M34 58 Q66 74 100 74 Q134 74 166 58"
            fill="none"
            stroke="#D9B36C"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="72" cy="59" r="5" fill={CREAM} />
          <circle cx="72" cy="59" r="2.2" fill="#7A2E3A" />
        </g>
      );

    case 'reform-printer':
      return (
        <g>
          <path
            d="M54 62 Q58 34 100 32 Q142 34 146 62 Q152 66 164 68 Q100 80 36 68 Q48 66 54 62 Z"
            fill="#6B5142"
          />
          <path
            d="M74 44 Q100 52 126 44"
            fill="none"
            stroke="#8A6A57"
            strokeWidth="2"
            opacity="0.7"
          />
          <circle cx="100" cy="32" r="3" fill="#574134" />
        </g>
      );

    case 'reconstruction-teacher':
      return (
        <g>
          <path d="M62 58 Q64 32 100 30 Q136 32 138 58 Z" fill="#46566E" />
          <rect x="62" y="52" width="76" height="9" fill="#334155" />
          <path d="M58 61 Q100 55 142 61 Q100 72 58 61 Z" fill="#2B3440" />
          <circle cx="100" cy="42" r="3.5" fill="#D9B36C" />
        </g>
      );

    case 'railroad-engineer':
      return (
        <g>
          <path d="M58 60 Q60 30 100 28 Q140 30 142 60 Z" fill="#EFE6D8" />
          <path
            d="M78 59 Q80 37 92 31 M100 60 Q100 34 100 28 M122 59 Q120 37 108 31"
            fill="none"
            stroke="#3E4D63"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path d="M52 59 Q100 52 148 59 Q110 70 52 59 Z" fill="#2E394A" />
          <circle cx="100" cy="27" r="4" fill="#2E394A" />
        </g>
      );

    case 'muckraker':
      return (
        <g>
          <ellipse cx="100" cy="62" rx="55" ry="12" fill="#5C4736" />
          <path d="M72 62 Q70 30 100 28 Q130 30 128 62 Z" fill="#5C4736" />
          <path d="M72 53 H128 V62 H72 Z" fill="#3A2D24" />
          <g transform="rotate(10 112 50)">
            <rect x="104" y="44" width="16" height="12" rx="1.5" fill={CREAM} />
            <rect x="107" y="48" width="10" height="1.6" fill="#7A2E3A" />
            <rect x="107" y="51" width="7" height="1.6" fill={TAUPE} />
          </g>
        </g>
      );

    case 'freedom-rider':
      return (
        <g>
          <path d="M52 64 Q52 28 100 28 Q148 28 148 64 Z" fill="#2F4059" />
          <path
            d="M70 34 V54 M88 30 V54 M112 30 V54 M130 34 V54"
            fill="none"
            stroke="#3F5270"
            strokeWidth="2"
            opacity="0.65"
          />
          <rect x="47" y="53" width="106" height="15" rx="7.5" fill="#26354A" />
        </g>
      );

    case 'digital-scholar':
      return (
        <g>
          <path
            d="M54 74 Q54 20 100 20 Q146 20 146 74"
            fill="none"
            stroke="#7A2E3A"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M54 74 Q54 26 100 25 Q146 26 146 74"
            fill="none"
            stroke={TAUPE}
            strokeWidth="2"
            opacity="0.55"
          />
          <rect
            x="39"
            y="62"
            width="22"
            height="38"
            rx="10"
            fill={CREAM}
            stroke="#7A2E3A"
            strokeWidth="4"
          />
          <rect
            x="139"
            y="62"
            width="22"
            height="38"
            rx="10"
            fill={CREAM}
            stroke="#7A2E3A"
            strokeWidth="4"
          />
          <rect x="45" y="71" width="10" height="20" rx="5" fill={TAUPE} opacity="0.7" />
          <rect x="145" y="71" width="10" height="20" rx="5" fill={TAUPE} opacity="0.7" />
        </g>
      );

    default:
      return null;
  }
}

/** Bottoms sit over the lower body, in front of the shirt hem. */
function Bottom({ id }: { id: string }) {
  // Shared shorts shape: curved waist, wide hips, two legs over the feet.
  const base =
    'M60 166 Q100 157 140 166 Q166 184 140 198 L110 198 L100 184 L90 198 L60 198 Q34 184 60 166 Z';

  switch (id) {
    case 'bottom-cedar-leggings':
      return (
        <g>
          <path d={base} fill="#8C5A3C" />
          <path
            d="M60 166 Q100 157 140 166"
            fill="none"
            stroke={CREAM}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M66 190 L68 198 M75 191 L76 198 M85 191 L85 198 M115 191 L115 198 M125 191 L124 198 M134 190 L132 198"
            stroke={CREAM}
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.85"
          />
          <circle cx="100" cy="171" r="3" fill={CREAM} />
        </g>
      );

    case 'bottom-printer-breeches':
      return (
        <g>
          <path d={base} fill="#4B3B31" />
          <rect x="60" y="185" width="31" height="12" rx="4" fill="#2F2620" />
          <rect x="109" y="185" width="31" height="12" rx="4" fill="#2F2620" />
          <circle cx="75" cy="191" r="3.4" fill="#D9B36C" />
          <circle cx="125" cy="191" r="3.4" fill="#D9B36C" />
          <path
            d="M86 166 Q100 161 114 166"
            fill="none"
            stroke="#2F2620"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="100" cy="171" r="2.4" fill="#D9B36C" />
        </g>
      );

    case 'bottom-buff-trousers':
      return (
        <g>
          <path d={base} fill="#E7D5AE" />
          <path
            d="M61 168 Q44 182 61 195"
            fill="none"
            stroke="#33435E"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M139 168 Q156 182 139 195"
            fill="none"
            stroke="#33435E"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path d="M100 168 V183" stroke="#C9B58B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="100" cy="171" r="2.6" fill="#33435E" />
          <circle cx="100" cy="178" r="2.6" fill="#33435E" />
        </g>
      );

    case 'bottom-reform-trousers':
      return (
        <g>
          <path d={base} fill="#4A4A52" />
          <rect x="60" y="162" width="80" height="8" rx="4" fill="#3A3A42" />
          <path
            d="M72 172 L70 196 M88 174 L88 196 M112 174 L112 196 M128 172 L130 196"
            stroke="#6E6E78"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.85"
          />
          <rect x="94" y="162" width="12" height="8" rx="2" fill="#D9B36C" />
        </g>
      );

    case 'bottom-slate-trousers':
      return (
        <g>
          <path d={base} fill="#46566E" />
          <path d="M100 168 V184" stroke="#6C7F9C" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M64 190 Q74 194 86 192"
            fill="none"
            stroke="#6C7F9C"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <rect
            x="70"
            y="176"
            width="14"
            height="10"
            rx="2.5"
            fill="none"
            stroke="#6C7F9C"
            strokeWidth="2"
          />
          <circle cx="100" cy="171" r="2.6" fill="#D9B36C" />
        </g>
      );

    case 'bottom-rail-trousers':
      return (
        <g>
          <path d={base} fill="#3F5670" />
          <path
            d="M60 166 Q100 157 140 166"
            fill="none"
            stroke="#D9B36C"
            strokeWidth="2.4"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
          <path
            d="M59 194 H89 M111 194 H141"
            stroke="#D9B36C"
            strokeWidth="2.4"
            strokeDasharray="5 4"
          />
          <circle cx="100" cy="171" r="3.2" fill="#D9B36C" />
          <rect
            x="118"
            y="176"
            width="16"
            height="12"
            rx="3"
            fill="#33475E"
            stroke="#D9B36C"
            strokeWidth="1.6"
          />
        </g>
      );

    case 'bottom-press-slacks':
      return (
        <g>
          <path d={base} fill="#B79B7B" />
          <rect x="60" y="164" width="80" height="7" rx="3.5" fill="#5C4736" />
          <rect
            x="93"
            y="163"
            width="14"
            height="9"
            rx="2.5"
            fill="none"
            stroke="#D9B36C"
            strokeWidth="2.4"
          />
          <path
            d="M82 176 L80 196 M120 176 L122 196"
            stroke="#9E8264"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      );

    case 'bottom-rider-jeans':
      return (
        <g>
          <path d={base} fill="#5B7A9A" />
          <rect x="58" y="190" width="34" height="9" rx="3.5" fill="#7D9AB6" />
          <rect x="108" y="190" width="34" height="9" rx="3.5" fill="#7D9AB6" />
          <path
            d="M60 167 Q100 158 140 167"
            fill="none"
            stroke="#7D9AB6"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M72 175 H88 V184 H80 Q72 184 72 176 Z"
            fill="none"
            stroke="#E7D5AE"
            strokeWidth="1.8"
            strokeDasharray="2.5 2.5"
          />
          <circle cx="100" cy="171" r="2.8" fill="#D9B36C" />
        </g>
      );

    case 'bottom-campus-joggers':
      return (
        <g>
          <path d={base} fill="#7A2E3A" />
          <path
            d="M62 170 Q46 183 62 194"
            fill="none"
            stroke={CREAM}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <path
            d="M138 170 Q154 183 138 194"
            fill="none"
            stroke={CREAM}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
          <rect x="58" y="190" width="34" height="10" rx="4" fill="#652631" />
          <rect x="108" y="190" width="34" height="10" rx="4" fill="#652631" />
          <path d="M92 166 V178 M108 166 V178" stroke={CREAM} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="100" cy="171" r="2.6" fill={CREAM} />
        </g>
      );

    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Marlo anatomy                                                       */
/* ------------------------------------------------------------------ */

function BackArms({ state, color }: { state: MarloState; color: string }) {
  const left = (
    <ellipse cx="53" cy="151" rx="13.5" ry="22.5" transform="rotate(10 53 151)" fill={color} />
  );
  const right = (
    <ellipse cx="147" cy="151" rx="13.5" ry="22.5" transform="rotate(-10 147 151)" fill={color} />
  );

  if (state === 'happy') {
    return (
      <g>
        <path d="M62 139 L36 110" stroke={color} strokeWidth="24" strokeLinecap="round" />
        <path d="M138 139 L164 110" stroke={color} strokeWidth="24" strokeLinecap="round" />
        <circle cx="36" cy="110" r="7.5" fill={TAUPE_LIGHT} opacity="0.55" />
        <circle cx="164" cy="110" r="7.5" fill={TAUPE_LIGHT} opacity="0.55" />
      </g>
    );
  }

  if (state === 'encouraging') {
    return (
      <g>
        {left}
        <path d="M138 141 L164 112" stroke={color} strokeWidth="24" strokeLinecap="round" />
        <circle cx="164" cy="112" r="7.5" fill={TAUPE_LIGHT} opacity="0.55" />
      </g>
    );
  }

  if (state === 'thinking') {
    return left;
  }

  return (
    <g>
      {left}
      {right}
    </g>
  );
}

function ThinkingArm({ color }: { color: string }) {
  return (
    <g>
      <path
        d="M146 152 Q150 136 130 129 Q122 126 116 124"
        stroke={color}
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="115" cy="124" r="9.5" fill={color} />
      <circle cx="113" cy="124" r="3.4" fill={TAUPE_LIGHT} opacity="0.5" />
    </g>
  );
}

function MarloFace({ state }: { state: MarloState }) {
  const happy = state === 'happy';
  const thinking = state === 'thinking';
  const encouraging = state === 'encouraging';
  const blushOpacity = happy ? 0.75 : encouraging ? 0.6 : thinking ? 0.3 : 0.45;

  return (
    <g>
      {/* Rosy cheeks */}
      <ellipse cx="65" cy="109" rx="8.5" ry="4.5" fill={BLUSH} opacity={blushOpacity} />
      <ellipse cx="135" cy="109" rx="8.5" ry="4.5" fill={BLUSH} opacity={blushOpacity} />

      {/* Cream muzzle */}
      <ellipse cx="100" cy="112" rx="25" ry="19" fill={CREAM} />

      {/* Eyes */}
      {happy ? (
        <g fill="none" stroke={INK} strokeWidth="4.4" strokeLinecap="round">
          <path d="M70 90 Q78 80 86 90" />
          <path d="M114 90 Q122 80 130 90" />
        </g>
      ) : (
        <g>
          <circle cx={thinking ? 80 : 78} cy={thinking ? 86.5 : 89} r="5.6" fill={INK} />
          <circle cx={thinking ? 124 : 122} cy={thinking ? 86.5 : 89} r="5.6" fill={INK} />
          <circle
            cx={thinking ? 81.5 : 76.2}
            cy={thinking ? 84.6 : 87.2}
            r="1.6"
            fill="#FFFFFF"
            opacity="0.82"
          />
          <circle
            cx={thinking ? 125.5 : 120.2}
            cy={thinking ? 84.6 : 87.2}
            r="1.6"
            fill="#FFFFFF"
            opacity="0.82"
          />
        </g>
      )}

      {/* Gentle brows for thinking / encouraging */}
      {thinking && (
        <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round">
          <path d="M67 78 Q75 74 83 77" />
          <path d="M116 76 Q124 71 133 76" />
        </g>
      )}
      {encouraging && (
        <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round">
          <path d="M69 80 Q77 76 85 79" />
          <path d="M115 79 Q123 76 131 80" />
        </g>
      )}

      {/* Nose */}
      <path
        d="M100 102 Q108 102 106.5 107 Q104 110.5 100 109.5 Q96 110.5 93.5 107 Q92 102 100 102 Z"
        fill={INK}
      />
      <circle cx="98.2" cy="104.6" r="1.3" fill="#FFFFFF" opacity="0.55" />

      {/* Mouth */}
      {happy && (
        <g>
          <path d="M100 109.5 V112.5" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M88 112 Q100 140 112 112 Z" fill={MOUTH} />
          <path d="M95 121 Q100 117 105 121 Q100 127 95 121 Z" fill={TONGUE} />
        </g>
      )}
      {encouraging && (
        <g>
          <path d="M100 109.5 V112.5" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M90 113 Q100 131 110 113 Z" fill={MOUTH} />
          <path d="M95 120 Q100 117 105 120 Q100 125 95 120 Z" fill={TONGUE} />
        </g>
      )}
      {thinking && (
        <g fill="none" stroke={INK} strokeWidth="2.3" strokeLinecap="round">
          <path d="M100 109.5 V113" />
          <path d="M94 117.5 Q100 121.5 106 116.5" />
        </g>
      )}
      {state === 'idle' && (
        <g fill="none" stroke={INK} strokeWidth="2.3" strokeLinecap="round">
          <path d="M100 109.5 V113.5" />
          <path d="M100 113.5 Q94.5 120 89 115" />
          <path d="M100 113.5 Q105.5 120 111 115" />
        </g>
      )}
    </g>
  );
}

function StateExtras({ state }: { state: MarloState }) {
  if (state === 'thinking') {
    return (
      <g>
        <circle cx="152" cy="46" r="4" fill={CREAM} stroke={TAUPE} strokeWidth="1.8" />
        <circle cx="165" cy="32" r="6.5" fill={CREAM} stroke={TAUPE} strokeWidth="1.8" />
        <circle cx="181" cy="16" r="10" fill={CREAM} stroke={TAUPE} strokeWidth="2" />
        <circle cx="177.5" cy="16" r="1.8" fill={TAUPE} />
        <circle cx="184.5" cy="16" r="1.8" fill={TAUPE} />
      </g>
    );
  }

  return null;
}

function MarloArt({
  state,
  look,
  label,
}: {
  state: MarloState;
  look: MarloLook;
  label: string;
}) {
  const armsColor = SHIRT_ARM_COLORS[look.shirt] ?? TAUPE;
  const hatArt = HAT_ART[look.hat];
  const shirtArt = SHIRT_ART[look.shirt];
  const hasShirt = look.shirt !== DEFAULT_LOOK.shirt;

  return (
    <svg
      viewBox="0 0 200 220"
      width="100%"
      height="100%"
      role="img"
      aria-label={label}
      className="overflow-visible"
    >
      {/* Ground shadow */}
      <ellipse cx="100" cy="205" rx="46" ry="7" fill="#3A2A26" opacity="0.1" />

      {/* Feet */}
      <ellipse cx="77" cy="195" rx="18" ry="10" fill={TAUPE_DARK} />
      <ellipse cx="123" cy="195" rx="18" ry="10" fill={TAUPE_DARK} />

      {/* Round body */}
      <ellipse cx="100" cy="153" rx="44" ry="42" fill={TAUPE} />
      {!hasShirt && (
        <ellipse cx="100" cy="164" rx="26" ry="22" fill={TAUPE_LIGHT} opacity="0.6" />
      )}

      {/* Shirt */}
      {shirtArt && <Shirt id={shirtArt} />}

      {/* Bottoms */}
      <Bottom id={look.bottom} />

      {/* Arms behind the head */}
      <BackArms state={state} color={armsColor} />

      {/* Ears */}
      <circle cx="59" cy="56" r="19" fill={TAUPE} />
      <circle cx="141" cy="56" r="19" fill={TAUPE} />
      <circle cx="59" cy="56" r="9.5" fill={TAUPE_LIGHT} />
      <circle cx="141" cy="56" r="9.5" fill={TAUPE_LIGHT} />

      {/* Head */}
      <circle cx="100" cy="96" r="52" fill={TAUPE} />

      {/* Face */}
      <MarloFace state={state} />

      {/* Paw on chin for thinking */}
      {state === 'thinking' && <ThinkingArm color={armsColor} />}

      {/* Hat */}
      {hatArt && <Headwear id={hatArt} />}

      {/* Thought bubbles */}
      <StateExtras state={state} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Marlo component                                                     */
/* ------------------------------------------------------------------ */

export interface MarloProps {
  state?: MarloState;
  /** Equipped hat, shirt and bottom. Missing pieces fall back to free pieces. */
  look?: Partial<MarloLook> | null;
  size?: number;
  className?: string;
  /** Optional responsive width classes (for example "w-44 sm:w-56"). */
  widthClassName?: string;
  /** Set false for static wardrobe thumbnails. */
  animated?: boolean;
  /** Study screens hide Marlo in calm mode. The Me stage keeps a still preview. */
  hideInCalm?: boolean;
  /** Supportive line shown above Marlo for the encouraging state. */
  hint?: string;
  label?: string;
}

/**
 * Marlo — a small, round bear cub. Taupe fur, cream muzzle, dot eyes.
 * States: idle, happy, thinking, encouraging. There are no sad or guilt states.
 */
export default function Marlo({
  state = 'idle',
  look: lookProp,
  size = 96,
  className,
  widthClassName,
  animated = true,
  hideInCalm = false,
  hint,
  label,
}: MarloProps) {
  const reduce = useReducedMotion();
  const [calm] = useCalmMode();
  const look = normalizeLook(lookProp);

  if (hideInCalm && calm) return null;

  const allowMotion = animated && !reduce && !calm;
  const stateLabel = STATE_LABEL[state];
  const lookLabel = getLookName(look);
  const ariaLabel =
    label ??
    `${lookLabel === 'Classic Marlo' ? 'Classic Marlo' : `Marlo wearing ${lookLabel}`}, a friendly bear cub, ${stateLabel}.`;

  let animate: { y: number[] | number; rotate: number[] | number; scale: number[] | number } = {
    y: 0,
    rotate: 0,
    scale: 1,
  };
  let transition: {
    duration: number;
    ease?: 'easeOut' | 'easeInOut';
    repeat?: number;
  } = { duration: 0 };

  if (allowMotion) {
    if (state === 'happy') {
      animate = { y: [0, -10, 0], rotate: [0, -2.5, 2.5, 0], scale: [1, 1.05, 1] };
      transition = { duration: 0.7, ease: 'easeOut' };
    } else if (state === 'thinking') {
      animate = { y: [0, -2, 0], rotate: [-2.5, 2.5, -2.5], scale: 1 };
      transition = { duration: 2.8, repeat: Infinity, ease: 'easeInOut' };
    } else if (state === 'encouraging') {
      animate = { y: [0, -5, 0], rotate: [0, 2, 0], scale: 1 };
      transition = { duration: 1.5, repeat: Infinity, ease: 'easeInOut' };
    } else {
      animate = { y: [0, -3, 0], rotate: 0, scale: [1, 1.015, 1] };
      transition = { duration: 3.6, repeat: Infinity, ease: 'easeInOut' };
    }
  }

  return (
    <div className={cn('flex flex-col items-end gap-2 select-none', className)}>
      {state === 'encouraging' && hint && (
        <motion.p
          initial={allowMotion ? { opacity: 0, y: 4 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: allowMotion ? 0.3 : 0 }}
          className="flat-chip rounded-2xl px-3 py-2 text-xs font-semibold text-foreground leading-snug max-w-[168px] text-right"
        >
          {hint}
        </motion.p>
      )}
      <motion.div
        key={state}
        initial={false}
        animate={animate}
        transition={transition}
        style={widthClassName ? { aspectRatio: '200 / 220' } : { width: size, height: size * 1.1 }}
        className={cn('shrink-0 origin-bottom', widthClassName)}
      >
        <MarloArt state={state} look={look} label={ariaLabel} />
      </motion.div>
    </div>
  );
}
