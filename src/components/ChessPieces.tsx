import React, { createContext, useContext, useId } from 'react';
import { Color, PieceSymbol } from 'chess.js';
import { PieceStyleId } from '../types/chess';
import { PIECE_STYLES } from '../data/themes';

const PieceStyleContext = createContext<PieceStyleId>('classic');

export const PieceStyleProvider: React.FC<{
  styleId: PieceStyleId;
  children: React.ReactNode;
}> = ({ styleId, children }) => (
  <PieceStyleContext.Provider value={styleId}>
    {children}
  </PieceStyleContext.Provider>
);

interface ChessPieceProps {
  type: PieceSymbol;
  color: Color;
  styleId?: PieceStyleId;
  className?: string;
}

export const ChessPiece: React.FC<ChessPieceProps> = ({
  type,
  color,
  styleId,
  className = 'w-full h-full',
}) => {
  const ctxStyle = useContext(PieceStyleContext);
  const resolvedStyleId = styleId ?? ctxStyle;
  const spec = PIECE_STYLES[resolvedStyleId] ?? PIECE_STYLES.classic;
  const uid = useId();
  const gradId = `cp-grad-${uid}`;
  const doomCoreGradId = `cp-doom-core-${uid}`;
  const doomTrimGradId = `cp-doom-trim-${uid}`;

  const isWhite = color === 'w';
  const baseFill = isWhite ? spec.whiteFill : spec.blackFill;
  const endFill = isWhite ? spec.whiteFillEnd : spec.blackFillEnd;
  const stroke = isWhite ? spec.whiteStroke : spec.blackStroke;
  const detail = isWhite ? spec.whiteDetail : spec.blackDetail;
  const sw = spec.strokeWidth;
  const variant = spec.variant;

  const cloakColor = isWhite ? '#155E43' : '#103D2C';
  const cloakHighlight = isWhite ? '#1D7B57' : '#185A41';
  const armorHighlight = isWhite ? '#FFFFFF' : '#64748B';
  const armorPlate = isWhite ? '#CBD5E1' : '#161F1C';

  const useGradient =
    variant === 'spatial' ||
    variant === 'doom' ||
    (baseFill !== endFill && (variant === 'neo' || variant === 'staunton'));
  const fill = useGradient ? `url(#${gradId})` : baseFill;

  const renderDefs = () =>
    useGradient ? (
      <defs>
        <linearGradient id={gradId} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor={baseFill} />
          {variant === 'doom' && (
            <stop offset="52%" stopColor={isWhite ? '#D6E0EA' : '#16201C'} />
          )}
          <stop offset="100%" stopColor={endFill} />
        </linearGradient>
        {variant === 'doom' && (
          <>
            <radialGradient id={doomCoreGradId} cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#A7F3D0" />
              <stop offset="45%" stopColor={detail} />
              <stop offset="100%" stopColor="#064E3B" />
            </radialGradient>
            <linearGradient id={doomTrimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={cloakHighlight} />
              <stop offset="100%" stopColor={cloakColor} />
            </linearGradient>
          </>
        )}
      </defs>
    ) : null;

  const renderHighlightRim = (d: string) =>
    variant === 'spatial' ? (
      <path
        d={d}
        fill="none"
        stroke={isWhite ? '#FFFFFF' : detail}
        strokeWidth="1.05"
        strokeLinecap="round"
        opacity={isWhite ? 0.65 : 0.35}
      />
    ) : null;

  switch (type) {
    case 'p':
      if (variant === 'doom') {
        return (
          <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
            {renderDefs()}
            {/* Sentinel Hooded Cloak Backing */}
            <path
              d="M22.5 7.2c-4.2 0-7 2.8-7.4 6.6-.2 1.8.3 3.2 1.1 4.4-2.5 2-4.7 6.3-5.2 12.8h23c-.5-6.5-2.7-10.8-5.2-12.8.8-1.2 1.3-2.6 1.1-4.4-.4-3.8-3.2-6.6-7.4-6.6z"
              fill={`url(#${doomTrimGradId})`}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {/* Armored Doombot Faceplate & Shoulder Pauldrons */}
            <path
              d="M22.5 9.2c-2.6 0-4.4 1.8-4.4 4.2 0 1.4.6 2.6 1.4 3.4l-2.8 1.6c-1.7 1-2.5 2.7-2.2 4.5.3 1.3 1.4 2.3 2.6 2.7-2.6 1.8-5.6 5.4-6.1 12.9h23c-.5-7.5-3.5-11.1-6.1-12.9 1.2-.4 2.3-1.4 2.6-2.7.3-1.8-.5-3.5-2.2-4.5l-2.8-1.6c.8-.8 1.4-2 1.4-3.4 0-2.4-1.8-4.2-4.4-4.2z"
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {/* Base Plinth */}
            <path
              d="M10.5 39.5h24v-2.6c0-.8-.7-1.4-1.6-1.4H12.1c-.9 0-1.6.6-1.6 1.4v2.6z"
              fill={armorPlate}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {/* Visor Slit & Chest Reactor */}
            <path d="M19.3 12.7l3.2.8 3.2-.8" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" fill="none" />
            <path d="M19.8 12.8l2.7.6 2.7-.6" stroke={detail} strokeWidth="1.15" strokeLinecap="round" fill="none" />
            <path d="M20.3 15.8h4.4" stroke={stroke} strokeWidth="1.1" strokeLinecap="round" opacity="0.65" />
            <circle cx="22.5" cy="24.2" r="2.2" fill={`url(#${doomCoreGradId})`} stroke={stroke} strokeWidth="1" />
            {/* Armor Seam & Rivets */}
            <path d="M16.5 29.8c2.2-1 9.8-1 12 0M13.5 36.8h18" stroke={detail} strokeWidth="1" strokeLinecap="round" opacity="0.75" />
            <circle cx="15.8" cy="21.5" r="0.85" fill={armorHighlight} opacity="0.7" />
            <circle cx="29.2" cy="21.5" r="0.85" fill={armorHighlight} opacity="0.7" />
          </svg>
        );
      }
      if (variant === 'modern') {
        return (
          <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
            <circle
              cx="22.5"
              cy="13.5"
              r="4.3"
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
            />
            <path
              d="M17.5 20.5c0-1.4 2.2-2.2 5-2.2s5 .8 5 2.2c0 2.1-1.3 3.7-2.4 4.8 3.2 1.6 6.4 5.7 6.9 13.7H13c.5-8 3.7-12.1 6.9-13.7-1.1-1.1-2.4-2.7-2.4-4.8z"
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          {renderDefs()}
          <path
            d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {variant === 'outline' && (
            <g stroke={detail} strokeWidth="1" fill="none" opacity="0.65">
              <circle cx="22.5" cy="13" r="1.7" />
              <path d="M18 21h9M14.5 36.2h16" strokeLinecap="round" />
            </g>
          )}
          {variant === 'neo' && (
            <path
              d="M17.5 26.2h10M15 36.5h15"
              stroke={detail}
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity={isWhite ? 0.4 : 0.6}
            />
          )}
          {variant !== 'outline' && !isWhite && (
            <path
              d="M15.5 36.5h14"
              stroke={detail}
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.45"
            />
          )}
          {renderHighlightRim('M21 10.6c-1 .4-1.5 1.4-1.3 2.6M15.2 35c.8-3.8 2.6-6.2 4.6-7.4')}
        </svg>
      );

    case 'r':
      if (variant === 'doom') {
        return (
          <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
            {renderDefs()}
            {/* Latverian Citadel Bastion Tower */}
            <g stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
              {/* Battlements */}
              <path
                d="M10.5 14.5V8.5h4.5v2.6h4.2V8.5h6.6v2.6H30V8.5h4.5v6L31.5 18v12l2.5 3v2.5H11V33l2.5-3V18l-3-3.5z"
                fill={fill}
              />
              {/* Reinforced Base Plinth */}
              <path d="M9 39.5h27v-4H9v4z" fill={armorPlate} />
              {/* Inner Emerald Fortress Banner / Core */}
              <path
                d="M18.5 18.5h8v10.5l-4 2.2-4-2.2V18.5z"
                fill={`url(#${doomTrimGradId})`}
              />
            </g>
            {/* Steel Rib Lines & Arcane Energy Core */}
            <path d="M11 14.5h23M13.5 18h18M13.5 30h18M11.5 33.2h22" stroke={detail} strokeWidth="1.1" strokeLinecap="round" opacity="0.8" />
            <path d="M22.5 20.5v7.2M20.2 23.2h4.6" stroke="#A7F3D0" strokeWidth="1.3" strokeLinecap="round" />
            <circle cx="12.8" cy="11.5" r="0.8" fill={detail} />
            <circle cx="32.2" cy="11.5" r="0.8" fill={detail} />
            <path d="M15.5 20.5v8M29.5 20.5v8" stroke={armorHighlight} strokeWidth="1" strokeLinecap="round" opacity="0.45" />
          </svg>
        );
      }
      if (variant === 'modern') {
        return (
          <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
            <g
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 10h5v3h3.5v-3h4v3H28v-3h5v7l-2.5 2.5v11.5l2.5 2.5V39H12v-5.5l2.5-2.5V19.5L12 17V10z" />
              <path d="M14.5 33.5h16" fill="none" />
            </g>
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          {renderDefs()}
          <g
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
            <path d="M34 14l-3 3H14l-3-3" />
            <path d="M31 17v12.5H14V17" />
            <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
            <path d="M11 14h23" fill="none" />
          </g>
          {(variant === 'outline' || variant === 'neo' || !isWhite) && (
            <g
              stroke={detail}
              strokeWidth={variant === 'outline' ? 1.2 : 1}
              strokeLinecap="round"
              opacity={variant === 'outline' ? 0.72 : isWhite ? 0.35 : 0.55}
            >
              <path d="M14 16.5h17" />
              <path d="M14 29.5h17" />
              <path d="M12.5 32.5h20" />
              {variant === 'outline' && (
                <path d="M18.5 19.5v7.5M26.5 19.5v7.5" />
              )}
            </g>
          )}
          {renderHighlightRim('M16 19v8.5M11.5 37.2h12')}
        </svg>
      );

    case 'n':
      if (variant === 'doom') {
        return (
          <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
            {renderDefs()}
            {/* Armored Latverian War-Steed Barding */}
            <path
              d="M22 9.5c9.8 1 15.8 8.2 15.3 29.5H13.5c0-6.5 5-8.5 7.2-14.2l-5.8 5.2-4.6-1.2-2.1-3.2 5.4-10.2c1.2-1.8 1.5-3.4 1.2-5 1.4 0 2.5 1.8 2.5 1.8h2s1-2.2 2.7-2.7z"
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Emerald Mane Cloak Crest */}
            <path
              d="M24.5 10.6c6.6 2.1 10.2 8.2 10.2 23.6l-3.6 1.3c-.6-11.2-2.9-18-8.2-22.4l1.6-2.5z"
              fill={`url(#${doomTrimGradId})`}
              stroke={stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Steel Cheek & Neck Armor Plates */}
            <path
              d="M17.5 17.8l4.8 1.8-2.4 4.2-4.4-1.7z"
              fill={armorPlate}
              stroke={stroke}
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <path
              d="M20.5 29.5c4.2 1.8 9.2 1.8 13.8 0M16.5 34.5h17.8"
              stroke={detail}
              strokeWidth="1.2"
              strokeLinecap="round"
              fill="none"
            />
            {/* Glowing Emerald Cyber-Eye & Nostril */}
            <path d="M13.3 15.4l3.5.7-1.4 1.6z" fill={detail} />
            <circle cx="10.8" cy="25.6" r="0.8" fill={detail} />
            {/* Base */}
            <path
              d="M12 39.5h26.2v-2.4H12v2.4z"
              fill={armorPlate}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
          </svg>
        );
      }
      if (variant === 'modern') {
        return (
          <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
            <g
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 9.5c9 1.5 15 8.5 14.5 29.5H12.5l1-4.5c1-4.5 7-7.5 6.5-15l-4 3-6.5-1.5-2-3.5L14 12l2-4 5 1.5z" />
              <circle cx="15" cy="15.5" r="1.15" fill={detail} stroke="none" />
            </g>
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          {renderDefs()}
          <g
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
            <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
            <circle cx="15" cy="15.5" r="0.95" fill={detail} stroke="none" />
            <path
              d="M9.5 25.5a0.5 0.5 0 1 1-1 0 0.5 0.5 0 1 1 1 0z"
              fill={detail}
              stroke="none"
            />
          </g>
          {(variant === 'outline' || variant === 'neo' || !isWhite) && (
            <path
              d="M24.5 10.5c7.5 1.5 11.5 7 11.5 26"
              fill="none"
              stroke={detail}
              strokeWidth={variant === 'outline' ? 1.25 : 1.1}
              strokeLinecap="round"
              opacity={variant === 'outline' ? 0.72 : isWhite ? 0.32 : 0.45}
            />
          )}
          {renderHighlightRim('M26.5 12.2c5.5 2 8.2 7 8 22')}
        </svg>
      );

    case 'b':
      if (variant === 'doom') {
        return (
          <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
            {renderDefs()}
            {/* Arcane Cloak Mantle */}
            <path
              d="M11.5 34.5c1.5-5.5 4.2-9 6.5-10.8 0 0-3.5-8.2 4.5-13.2 8 5 4.5 13.2 4.5 13.2 2.3 1.8 5 5.3 6.5 10.8H11.5z"
              fill={`url(#${doomTrimGradId})`}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {/* Armored Doom Warlock Mitre & Chestplate */}
            <path
              d="M15.5 32.5c2.2 2.2 11.8 2.2 14 0 .4-1.5 0-2.5 0-2.5 0-2.4-2.2-3.8-2.2-3.8 4.8-2 5.2-11-4.8-15.2-10 4.2-9.6 13.2-4.8 15.2 0 0-2.2 1.4-2.2 3.8 0 0-.4 1 0 2.5z"
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {/* Crown Orb & Pedestal */}
            <circle cx="22.5" cy="8" r="2.7" fill={`url(#${doomCoreGradId})`} stroke={stroke} strokeWidth={sw} />
            <path
              d="M9 36.2c3.4-.9 10.1.4 13.5-2 3.4 2.4 10.1 1.1 13.5 2 0 0 1.6.5 2.8 1.9-.7.9-1.6 1-2.9.5-3.4-.9-10.1.5-13.4-.9-3.3 1.4-10 0-13.4.9-1.3.5-2.2.4-2.9-.5 1.2-1.4 2.8-1.9 2.8-1.9z"
              fill={armorPlate}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {/* Diagonal Visor & Latverian Rune Crest */}
            <path d="M18.8 17.8l3.7 1.4 3.7-1.4" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" fill="none" />
            <path d="M19.4 18l3.1 1.1 3.1-1.1" stroke={detail} strokeWidth="1.1" strokeLinecap="round" fill="none" />
            <path d="M22.5 21.5l2.2 2.5-2.2 2.5-2.2-2.5z" fill={detail} stroke={stroke} strokeWidth="0.9" />
            <path d="M17.5 29.8h10" stroke={detail} strokeWidth="1.15" strokeLinecap="round" />
          </svg>
        );
      }
      if (variant === 'modern') {
        return (
          <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
            <g
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="22.5" cy="8" r="2.6" />
              <path d="M16 31c-2.5-4.5-1.5-13.5 6.5-19 8 5.5 9 14.5 6.5 19l2 3.5H14l2-3.5z" />
              <path d="M10.5 38.5h24" />
            </g>
            <path
              d="M20.5 18.5l4.5 4.5M25 18.5l-4.5 4.5"
              stroke={detail}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          {renderDefs()}
          <g
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z" />
            <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
            <circle cx="22.5" cy="8" r="2.5" />
          </g>
          <g stroke={detail} strokeWidth={1.4} strokeLinecap="round" fill="none">
            <path d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" />
          </g>
          {renderHighlightRim('M19 14.5c-2.8 2.8-3 7.5-1.2 10.5')}
        </svg>
      );

    case 'q':
      if (variant === 'doom') {
        return (
          <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
            {renderDefs()}
            {/* Cloak Backdrop */}
            <path
              d="M9.5 26l-2 10.5h30L35.5 26c-8.5-1.4-17.5-1.4-26 0z"
              fill={`url(#${doomTrimGradId})`}
              stroke={stroke}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Crown Spires & Armored Bodice */}
            <g fill={fill} stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 24l-.3-13.5-5.2 13-3-14.2-3 14.2-5.2-13L14 24 6.5 13.5 9 26z" />
              <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
            </g>
            {/* Emerald Jewels on Every Spire */}
            <circle cx="6.2" cy="12" r="2.2" fill={`url(#${doomCoreGradId})`} stroke={stroke} strokeWidth="1.2" />
            <circle cx="14" cy="8.8" r="2.2" fill={`url(#${doomCoreGradId})`} stroke={stroke} strokeWidth="1.2" />
            <circle cx="22.5" cy="7.5" r="2.5" fill={`url(#${doomCoreGradId})`} stroke={stroke} strokeWidth="1.2" />
            <circle cx="31" cy="8.8" r="2.2" fill={`url(#${doomCoreGradId})`} stroke={stroke} strokeWidth="1.2" />
            <circle cx="38.8" cy="12" r="2.2" fill={`url(#${doomCoreGradId})`} stroke={stroke} strokeWidth="1.2" />
            {/* Diadem Filigree & Chest Arc Gem */}
            <path d="M11.5 30c4-1.1 18-1.1 22 0M12 33.5c6-1 15-1 21 0" stroke={detail} strokeWidth="1.25" strokeLinecap="round" fill="none" />
            <path d="M22.5 18.2l2.3 2.8-2.3 2.8-2.3-2.8z" fill={detail} stroke={stroke} strokeWidth="0.9" />
            <path d="M12.5 36.2c6 1 14 1 20 0" stroke={armorHighlight} strokeWidth="1" strokeLinecap="round" opacity="0.55" fill="none" />
          </svg>
        );
      }
      if (variant === 'modern') {
        return (
          <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
            <g
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="8" cy="13" r="2.2" />
              <circle cx="15" cy="9.5" r="2.2" />
              <circle cx="22.5" cy="8" r="2.3" />
              <circle cx="30" cy="9.5" r="2.2" />
              <circle cx="37" cy="13" r="2.2" />
              <path d="M11 32L8 15.5l7.5 10L15 12l7.5 13 7.5-13-.5 13.5 7.5-10L34 32v5.5H11V32z" />
            </g>
            <path d="M13 34.5h19" stroke={detail} strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          {renderDefs()}
          <g
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="6" cy="12" r="2.4" />
            <circle cx="14" cy="9" r="2.4" />
            <circle cx="22.5" cy="8" r="2.4" />
            <circle cx="31" cy="9" r="2.4" />
            <circle cx="39" cy="12" r="2.4" />
            <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" />
            <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
          </g>
          <g
            stroke={detail}
            strokeWidth={variant === 'outline' ? 1.35 : 1.2}
            strokeLinecap="round"
            fill="none"
            opacity={isWhite ? 0.75 : 0.65}
          >
            <path d="M11.5 30c3.5-1 18.5-1 22 0" />
            <path d="M12 33.5c6-1 15-1 21 0" />
            {variant === 'neo' && (
              <circle cx="22.5" cy="21" r="1.5" fill={detail} stroke="none" />
            )}
          </g>
          {renderHighlightRim('M11.5 36.2c6 1 16 1 22 0')}
        </svg>
      );

    case 'k':
      if (variant === 'doom') {
        return (
          <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
            {renderDefs()}
            {/* Sovereign Latverian Hooded Cloak & Shoulders */}
            <path
              d="M8.5 29c-2.5-5.8 1.5-13 8-14.2 1.5-2.8 3.6-4.2 6-4.2s4.5 1.4 6 4.2c6.5 1.2 10.5 8.4 8 14.2L34 37.2c-6 3.6-17 3.6-23 0L8.5 29z"
              fill={`url(#${doomTrimGradId})`}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {/* Royal Cross Crown Finial */}
            <path d="M22.5 10.8V5.2M19.8 7.6h5.4" stroke={detail} strokeWidth="2.1" strokeLinecap="round" />
            <path d="M22.5 10.8V5.2M19.8 7.6h5.4" stroke="#A7F3D0" strokeWidth="0.9" strokeLinecap="round" />
            {/* Armored Torso & Pauldrons */}
            <path
              d="M11.5 37c5.5 3.3 16.5 3.3 22 0v-6.5s6.8-3.8 4.2-8.8c-2.5-4.5-9.5-3.2-15.2 2.2-5.7-5.4-12.7-6.7-15.2-2.2-2.6 5 4.2 8.8 4.2 8.8V37z"
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {/* Iconic Forged Iron Doom Mask */}
            <path
              d="M22.5 11.4c-3.3 0-5.2 2.2-5.2 5.4 0 3.3 1.8 6.4 5.2 8 3.4-1.6 5.2-4.7 5.2-8 0-3.2-1.9-5.4-5.2-5.4z"
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            {/* Brow Ridge & Glowing Emerald Doom Eyes */}
            <path d="M18.2 16.2l4.3 1 4.3-1" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" fill="none" />
            <path d="M18.9 16.8l2.2.7M26.1 16.8l-2.2.7" stroke={detail} strokeWidth="1.5" strokeLinecap="round" />
            {/* Faceplate Grill & Rivets */}
            <path d="M20.3 20.5h4.4M21.2 22.3h2.6" stroke={stroke} strokeWidth="1" strokeLinecap="round" opacity="0.7" />
            {/* Cloak Clasp Twin Medallions & Chest Core */}
            <circle cx="15" cy="24.2" r="1.55" fill={`url(#${doomCoreGradId})`} stroke={stroke} strokeWidth="0.9" />
            <circle cx="30" cy="24.2" r="1.55" fill={`url(#${doomCoreGradId})`} stroke={stroke} strokeWidth="0.9" />
            <path d="M16.5 24.5c3.5 2 8.5 2 12 0" stroke={detail} strokeWidth="1.15" fill="none" opacity="0.85" />
            {/* Waist Armor Bands */}
            <path d="M11.8 30.2c5.5-2.8 15.9-2.8 21.4 0M11.8 33.6c5.5-2.8 15.9-2.8 21.4 0" stroke={detail} strokeWidth="1.25" strokeLinecap="round" fill="none" />
            <path d="M11.8 36.8c5.5-2.6 15.9-2.6 21.4 0" stroke={armorHighlight} strokeWidth="1" strokeLinecap="round" opacity="0.5" fill="none" />
          </svg>
        );
      }
      if (variant === 'modern') {
        return (
          <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
            <g
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22.5 12V6M19.5 8.5h6" fill="none" />
              <path d="M12 38v-7.5c-4-4-5.5-9-3.5-13.5 2.5-4.5 9.5-3.5 14 2 4.5-5.5 11.5-6.5 14-2 2 4.5.5 9.5-3.5 13.5V38H12z" />
            </g>
            <path
              d="M14 33h17M22.5 20v10"
              stroke={detail}
              strokeWidth="1.3"
              strokeLinecap="round"
              opacity="0.65"
            />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          {renderDefs()}
          <g
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M22.5 11.63V6M20 8h5" fill="none" />
            <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
            <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
          </g>
          <g
            stroke={detail}
            strokeWidth={variant === 'outline' ? 1.4 : 1.3}
            strokeLinecap="round"
            fill="none"
            opacity={isWhite ? 0.8 : 0.65}
          >
            <path d="M11.5 30c5.5-3 15.5-3 21 0" />
            <path d="M11.5 33.5c5.5-3 15.5-3 21 0" />
            <path d="M11.5 37c5.5-3 15.5-3 21 0" />
            {variant === 'neo' && <path d="M22.5 25.5v4.5" />}
          </g>
          {renderHighlightRim('M9.5 21.5c1.5-2.5 4.8-3 7.5-1')}
        </svg>
      );
  }
};
