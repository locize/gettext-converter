### 1.4.3

- security: `po2js` and `po2i18next` with a Buffer looked for the charset of the file with a regular expression that takes quadratic time on many empty lines: 80 KB of them blocked for about 3 seconds, 200 KB for about 15. It takes linear time now. A file passed as a string was not affected ([GHSA-m7h9-48qf-35rm](https://github.com/locize/gettext-converter/security/advisories/GHSA-m7h9-48qf-35rm), reported by [@salemalem](https://github.com/salemalem))
- fix: the charset is also found when six or more empty lines are before the header, and in a file that holds only a header after other lines

### 1.4.2

- fix: `js2i18next` / `po2i18next` keep a msgid named `constructor` or `prototype`, also as a segment of a nested one (`a##constructor`), which they left out since 1.3.3. `__proto__` is still left out
- security: the nested walk of `js2i18next` / `po2i18next` stepped into inherited objects for every name the 1.3.3 fix did not list: a msgid such as `toString##x`, `valueOf##x` or `hasOwnProperty##x` wrote `x` onto the built-in function that every object shares, and the key was lost. The walk steps only into objects of the result's own now, as the PO parser does since 1.3.4, so these keys come out as nested keys of their own and nothing is written onto a built-in
- security: prevent prototype pollution in `i18next2js` / `i18next2po` (i18next JSON to `.po`). A key whose context is named `__proto__` (`key<ctxSeparator>__proto__`) wrote its entries onto `Object.prototype`, and the plural forms of a key named `__proto__`, `constructor`, `toString` or `valueOf` (`__proto___plural`, `constructor_plural`, `valueOf_other` with `compatibilityJSON: 'v4'`) were grouped under the built-in of that name, so `.plurals` was written onto `Object.prototype`, `Object` or the built-in function and the entry was lost. The i18next keys and the translation table are read and written by own properties only now, so a context or msgid with such a name is an entry of its own and is written to the `.po` file, where `po2i18next` reads it back (a msgid `__proto__` itself stays out of its result, as before); a key `__proto__` that `JSON.parse` hands over was lost silently, and `keyasareference` with such a value threw
- fix: a locale named like a built-in property (a header `Language: constructor` of a `.po` file, or the `locale` given to `i18next2js` / `i18next2po`) is an unknown locale, like any name that is not in the plural and CLDR tables. The tables were read on a plain object, which handed out the built-in: `compatibilityJSON: 'v4'` and `i18next2js` threw (`Cannot read properties of undefined`), and `po2i18next` picked the wrong plural suffixes (`_0`, `_1`)
- fix: `js2i18next` / `po2i18next` with a text where a branch is needed (`a` and `a##b##c`) keep the text and leave out the key below it, as `a` and `a##b` did; `a` and `a##b##c` threw a `TypeError`

### 1.4.1

- fix: with `persistMsgIdPlural`, a plural entry kept no `msgctxt`: two plurals that differ only by their context (`msgctxt "cart"` / `msgctxt "list"` on the same `msgid` and `msgid_plural`) merged into one key in `po2i18next` / `js2i18next`. The context now stays on the key, before the plural suffix (`One item|#|{{count}} items<ctxSeparator>cart_plural`), where `i18next2po` reads it back. Without `persistMsgIdPlural`, or with `ignoreCtx`, nothing changes

### 1.4.0

- feat: `#, fuzzy` round trip. `i18next2po` / `i18next2js` take `fuzzy` (the keys to flag: an array, a `Set` or a `(key) => boolean`; plural and context forms and nested keys are matched), `po2i18next` / `js2i18next` with `fuzzy: true` return `{ resources, fuzzy }` (the resources as before plus the keys of the fuzzy entries)

### 1.3.4

- security: prevent prototype pollution in the PO parser via unsafe `msgctxt` (`__proto__`, `constructor`) ([GHSA-3qx4-pp8q-43c4](https://github.com/locize/gettext-converter/security/advisories/GHSA-3qx4-pp8q-43c4), reported by [@ibrahimaljaafreh](https://github.com/ibrahimaljaafreh))

### 1.3.3

- security: prevent prototype pollution in `js2i18next()` via unsafe translation keys (`__proto__`, `constructor`, `prototype`) ([#15](https://github.com/locize/gettext-converter/issues/15), reported by [@Dremig](https://github.com/Dremig))

### 1.3.2

- fix: nested array of objects ([#14](https://github.com/locize/gettext-converter/pull/14))

### 1.3.1

- fix: handle empty `msgid_plural` as valid plural in PO files, ensuring correct conversion to i18next plural format ([#13](https://github.com/locize/gettext-converter/issues/13))

### 1.3.0

- feat: introduce `fallbackToMsgId` option [12](https://github.com/locize/gettext-converter/issues/12)

### 1.2.4

- fix: key separator at the end of string not handled properly [9](https://github.com/locize/gettext-converter/issues/9)

### 1.2.3

- fix keyasareference option causes "corrupted" po file [7](https://github.com/locize/gettext-converter/pull/7)

### 1.2.2

- do not crash when ns is null

### 1.2.1

- fix suffix fallback in flatten

### 1.2.0

- compatibility with i18next-conv

### 1.1.3

- fix esm import

### 1.1.2

- overriding the plurals option for i18next-gettext-converter

### 1.1.1

- separate i18next2js

### 1.1.0

- introduce i18next v4 json format support

### 1.0.8

- plurals fix for kk

### 1.0.7

- plurals for tl

### 1.0.6

- plurals for ht and iw

### 1.0.5

- fix Macedonian plural formula
- transpile also esm

### 1.0.4

- fix plural rules for python

### 1.0.3

- fix export for node v14 cjs

### 1.0.2

- fix export for dynamic imports

### 1.0.1

- plurals: dev fallback

### 1.0.0

- first version
