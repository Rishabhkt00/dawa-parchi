import type { RouteKey } from '../types/medication';
import type { DictionaryRow } from './timeOfDay';

export const ROUTE_ROWS: DictionaryRow<RouteKey>[] = [
  {
    key: 'both_eyes',
    roman: ['dono aankhon mein', 'dono ankhon mein', 'dono aankh mein', 'dono ankh mein', 'both eyes'],
    devanagari: ['दोनों आँखों में', 'दोनों आंखों में', 'दोनों आँख में', 'दोनों आंख में'],
  },
  {
    key: 'right_eye',
    roman: ['dayin aankh mein', 'daayin aankh mein', 'daye aankh mein', 'right eye'],
    devanagari: ['दाहिनी आँख में', 'दायीं आँख में', 'दाहिनी आंख में', 'दायीं आंख में', 'दाएं आँख में', 'दाएं आंख में', 'दाहिने आंख में', 'दाहिने आँख में'],
  },
  {
    key: 'left_eye',
    roman: ['bayin aankh mein', 'baayin aankh mein', 'baye aankh mein', 'left eye'],
    devanagari: ['बाईं आँख में', 'बायीं आँख में', 'बाईं आंख में', 'बायीं आंख में', 'बाएं आँख में', 'बाएं आंख में'],
  },
  {
    key: 'both_ears',
    roman: ['dono kaan mein', 'dono kan mein', 'dono kaanon mein', 'both ears'],
    devanagari: ['दोनों कानों में', 'दोनों कान में'],
  },
  {
    key: 'nose',
    roman: ['naak mein', 'nose'],
    devanagari: ['नाक में', 'नाक के अंदर'],
  },
  {
    key: 'skin',
    roman: ['twacha par', 'skin par', 'on skin'],
    devanagari: ['त्वचा पर', 'स्किन पर', 'चमड़ी पर'],
  },
];
