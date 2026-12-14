import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests',testMatch:'navigation-back-visibility.spec.mjs',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true},projects:[{name:'chromium',use:{browserName:'chromium'}},{name:'webkit',use:{browserName:'webkit'}}],reporter:'list'});
