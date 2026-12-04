// The Vue single-file components of the theme, for the TypeScript files that import them.
declare module '*.vue' {
  import type {DefineComponent} from 'vue';
  const component: DefineComponent;
  export default component;
}

// Style sheets imported for their side effects.
declare module '*.css';
