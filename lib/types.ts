// Data models and TypeScript types
// Designed to map 1:1 with PocketBase collections / Prisma schema

export type GenreType =
  // Folklore & Raíz
  | 'Folklore'
  | 'Fusión Latinoamericana'
  | 'Tango'
  | 'Música Popular'
  | 'Chamamé'
  // Pop, Rock & Alternativo
  | 'Pop'
  | 'Rock'
  | 'Indie'
  | 'Metal / Punk'
  | 'Acústico / Cantautor'
  // Electrónica, EDM & Pista
  | 'EDM'
  | 'Dance'
  | 'Electrónica'
  | 'House / Techno'
  | 'Synthpop'
  // Urbana & Hip Hop
  | 'Música Urbana'
  | 'Trap'
  | 'Hip Hop'
  | 'Reggaeton'
  | 'R&B / Soul'
  // Tropical & Bailable
  | 'Cumbia'
  | 'Cuarteto'
  | 'Cumbia / Cuarteto'
  | 'Salsa / Bachata'
  // Instrumental & Fusión
  | 'Jazz / Instrumental'
  | 'Blues / Funk'
  | 'Reggae / Ska'
  | 'Música Clásica'
  | (string & {});

export type VideoPlatform = 'youtube' | 'tiktok' | 'facebook';

export type VideoType = 'live' | 'interview' | 'acoustic' | 'clip' | 'session';

export type EphemerisCategory =
  | 'lanzamientos'
  | 'billboard'
  | 'sadaic'
  | 'cosquin'
  | 'jesus_maria'
  | 'gardel'
  | 'internacional'
  | 'fallecimientos'
  | 'nacimientos'
  | 'homenajes'
  | 'curiosidades'
  // LATAM
  | 'latam_mexico'
  | 'latam_colombia'
  | 'latam_chile'
  | 'latam_peru'
  | 'latam_venezuela'
  | 'latam_bolivia'
  | 'latam_ecuador'
  | 'latam_uruguay'
  | 'latam_paraguay'
  | 'latam_brasil'
  | 'latam_centroamerica'
  | 'latam_caribe'
  | 'latam_festivales'
  | 'latam_premios';

export type DiscographyType = 'single' | 'ep' | 'album' | 'live_album';

export type ArtistAiLevel = 'none' | 'assisted' | 'full_ai';

export interface SocialLinks {
  spotify?: string;
  youtube?: string;
  instagram?: string;
  tiktok?: string;
  facebook?: string;
  twitter?: string;
  bandcamp?: string;
  website?: string;
  aiLevel?: ArtistAiLevel;
  referralSource?: string;
}

export interface DiscographyItem {
  id: string;
  title: string;
  type: DiscographyType;
  year: number;
  coverUrl: string;
  spotifyUrl?: string;
  tracksCount?: number;
  releaseDate?: string;
}

export interface AgendaEvent {
  id: string;
  title: string;
  venue: string;
  city: string;
  province: string;
  country: string;
  date: string; // ISO string or YYYY-MM-DD HH:mm
  ticketUrl?: string;
  ticketPrice?: string;
  isFree?: boolean;
  type: 'recital' | 'festival' | 'pena' | 'acustico' | 'feria';
}

export interface VideoItem {
  id: string;
  title: string;
  platform: VideoPlatform;
  url: string;
  embedUrl?: string;
  thumbnailUrl: string;
  channelOrAuthor: string;
  type: VideoType;
  duration?: string;
  publishedAt: string;
  views?: string;
  featured?: boolean;
  artistId?: string;
  artistName?: string;
}

export interface PressNote {
  id: string;
  title: string;
  medium: string;
  date: string;
  url?: string;
  excerpt: string;
}

export interface Artist {
  id: string;
  slug: string;
  stageName: string;
  realName?: string;
  genres: GenreType[];
  city: string;
  province: string;
  country: string;
  bio: string;
  shortBio: string;
  photoUrl: string;
  bannerUrl: string;
  featured: boolean;
  featuredOfWeek?: boolean;
  featuredOfWeekDate?: string;
  socials: SocialLinks;
  videos: VideoItem[];
  discography: DiscographyItem[];
  agenda: AgendaEvent[];
  press: PressNote[];
  gallery: string[];
  quotes?: string;
  createdDate: string;
  likesCount?: number;
  monthlyListeners?: string;
  aiLevel?: ArtistAiLevel;
}

export interface Interview {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  artistId: string;
  artistName: string;
  artistSlug: string;
  artistPhoto: string;
  host: string;
  date: string;
  summary: string;
  editorialText: string;
  keyHighlights: string[];
  videoUrl: string;
  videoPlatform: VideoPlatform;
  thumbnailUrl: string;
  featured?: boolean;
  category: 'Estudio' | 'En Vivo' | 'Acústico GUTA' | 'Especial';
  publishAt?: string;
}

export interface EphemerisItem {
  id: string;
  day: number;
  month: number;
  year: number;
  title: string;
  description: string;
  category: EphemerisCategory;
  categoryLabel: string;
  source?: string;
  imageUrl?: string;
  artistRelated?: string;
  impactBadge?: string;
  mbid?: string;
  country?: string;
  originCity?: string;
  ipi?: string;
}

export type AllianceSector =
  | 'global_footer'   // Recomendado: Visible en todas las secciones antes del footer
  | 'home_mid'        // Visible en la portada principal
  | 'artistas_catalog'// Visible en el catálogo de artistas
  | 'agenda_events'   // Visible en la cartelera de eventos
  | 'all_sections';   // Multisección transversal

export interface AlliancePartner {
  id: string;
  name: string;
  category?: string;       // e.g. "Equipamiento de Audio", "Luthier & Instrumentos", "Estudio de Grabación"
  imageUrl: string;        // URL de imagen/logo (adaptativo a cualquier alto/ancho)
  bannerUrl?: string;      // URL de banner horizontal panorámico de alta resolución
  phone?: string;          // Teléfono para llamadas directas
  whatsapp?: string;       // Número limpio para enlace wa.me directo
  instagramUrl?: string;   // Perfil de Instagram (@handle o link completo)
  websiteUrl?: string;     // Sitio web o tienda online
  email?: string;          // Email de contacto
  sector: AllianceSector;  // Sector asignado en la web
  active: boolean;         // Estado de publicación (activo/pausado)
  priority?: number;       // Orden de visualización (1, 2, 3...)
  description?: string;    // Breve reseña o eslogan institucional
  createdDate?: string;
  startDate?: string;      // Fecha de inicio de vigencia de los 30 días (ISO string o YYYY-MM-DD)
  endDate?: string;        // Fecha de fin de vigencia (ISO string o YYYY-MM-DD)
  sponsorUserId?: string;  // ID del usuario creador/auspiciante asociado
  pricePaid?: number;      // Monto en ARS pagado por el período de 30 días
  paymentStatus?: 'active' | 'expired' | 'manual_free' | 'pending'; // Estado comercial
  paymentId?: string;      // Identificador de la transacción de Mercado Pago
}

export type OfficialPlatformKey = 'tiktok' | 'facebook' | 'instagram' | 'kick' | 'twitch';

export interface SocialChannelConfig {
  handle: string; // e.g. "@sesionesrg" o "sesionesrg" o URL completa
  url?: string;   // URL calculada o personalizada
  active: boolean;
}

export interface OfficialSocialsSettings {
  id?: string;
  brandName: string; // e.g. "@sesionesrg" o "Sesiones RG"
  badgeText?: string; // e.g. "Canales Oficiales" o "En Vivo"
  tiktok: SocialChannelConfig;
  facebook: SocialChannelConfig;
  instagram: SocialChannelConfig;
  kick: SocialChannelConfig;
  twitch: SocialChannelConfig;
  updatedDate?: string;
}

export interface VoluntaryContribution {
  id: string;
  paymentId: string;
  amount: number;
  netAmount?: number;
  donorName: string;
  donorEmail?: string;
  message?: string;
  status: 'approved' | 'pending' | 'rejected' | string;
  paymentMethod?: string;
  paymentType?:
    | 'donation'
    | 'weekly_featured'
    | 'sponsor_alliance'
    | 'professional_featured'
    | 'manual'
    | string;
  date: string;
  created?: string;
}

export type ProfessionalCategoryKey =
  | 'sello_independiente'
  | 'productor_artistico'
  | 'productor_musical'
  | 'dj'
  | 'profesor_instrumento'
  | 'profesor_canto'
  | 'armonizador'
  | 'musico_sesionista'
  | 'voz_sesionista';

export type ProfessionalModality = 'Presencial' | 'Online' | 'Presencial y Online';

export interface MusicProfessional {
  id: string;
  slug: string;
  name: string;
  roleCategory: ProfessionalCategoryKey;
  secondaryCategories?: ProfessionalCategoryKey[];
  specialty: string; // Ej: "Guitarra, Charango y Arreglos Folklóricos"
  modality: ProfessionalModality;
  city: string;
  province: string;
  country: string;
  bio: string;
  shortBio: string;
  servicesList: string[]; // Lista de servicios ofrecidos
  photoUrl: string;
  bannerUrl?: string;
  whatsapp?: string;
  phone?: string;
  email: string;
  socials: SocialLinks;
  portfolioUrl?: string; // Link a YouTube o Spotify para mostrar su trabajo
  active: boolean;
  userId?: string;
  submittedAt: string; // ISO string de fecha de envío de postulación
  courtesyFeaturedUntil: string; // ISO string (submittedAt + 3 días corridos)
  paidFeatured: boolean; // Si tiene Destacado Semanal de Pago (7 días)
  paidFeaturedStart?: string; // ISO string o YYYY-MM-DD
  paidFeaturedUntil?: string; // ISO string o YYYY-MM-DD
  paymentId?: string;
  pricePaid?: number;
}




