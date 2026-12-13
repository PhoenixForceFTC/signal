package org.labs10100.signal;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * A small, strict JSON reader, so SIGNAL Core needs no JSON library. It accepts exactly what
 * JavaScript's JSON.parse accepts, which is what SIGNAL Studio uses, and reads values the same way:
 *
 * <ul>
 *   <li>objects become {@link LinkedHashMap}s in file order. A repeated key keeps its first
 *       position and its last value, as in JavaScript;
 *   <li>arrays become {@link List}s, strings {@link String}s, true and false {@link Boolean}s;
 *   <li>every number becomes a {@link Double}, as in JavaScript, so 100 and 100.0 are equal;
 *   <li>null becomes {@link #NULL}, so a missing field and a null field can be told apart.
 * </ul>
 *
 * <p>Nesting deeper than {@link #MAX_DEPTH} is refused. No valid pattern comes close.
 */
final class Json {
    /** Stands for JSON null. */
    static final Object NULL = new Object() {
        @Override
        public String toString() {
            return "null";
        }
    };

    static final int MAX_DEPTH = 32;

    /** Thrown for text that is not JSON. */
    static final class SyntaxException extends Exception {
        SyntaxException(String message, int position) {
            super(message + " at character " + (position + 1));
        }
    }

    private final String text;
    private int position;
    private int depth;

    private Json(String text) {
        this.text = text;
    }

    static Object parse(String text) throws SyntaxException {
        Json reader = new Json(text);
        reader.skipSpace();
        Object value = reader.value();
        reader.skipSpace();
        if (reader.position != text.length()) throw reader.error("Unexpected text after the JSON value");
        return value;
    }

    private Object value() throws SyntaxException {
        if (position >= text.length()) throw error("Unexpected end of text");
        char c = text.charAt(position);
        switch (c) {
            case '{': return object();
            case '[': return array();
            case '"': return string();
            case 't': return literal("true", Boolean.TRUE);
            case 'f': return literal("false", Boolean.FALSE);
            case 'n': return literal("null", NULL);
            default:
                if (c == '-' || (c >= '0' && c <= '9')) return number();
                throw error("Unexpected character '" + c + "'");
        }
    }

    private Map<String, Object> object() throws SyntaxException {
        enter();
        position++; // {
        Map<String, Object> map = new LinkedHashMap<>();
        skipSpace();
        if (peek('}')) {
            position++;
            depth--;
            return map;
        }
        while (true) {
            skipSpace();
            if (!peek('"')) throw error("Expected a field name in double quotes");
            String key = string();
            skipSpace();
            expect(':');
            skipSpace();
            map.put(key, value());
            skipSpace();
            if (peek(',')) {
                position++;
            } else {
                expect('}');
                depth--;
                return map;
            }
        }
    }

    private List<Object> array() throws SyntaxException {
        enter();
        position++; // [
        List<Object> list = new ArrayList<>();
        skipSpace();
        if (peek(']')) {
            position++;
            depth--;
            return list;
        }
        while (true) {
            skipSpace();
            list.add(value());
            skipSpace();
            if (peek(',')) {
                position++;
            } else {
                expect(']');
                depth--;
                return list;
            }
        }
    }

    private String string() throws SyntaxException {
        position++; // opening quote
        StringBuilder out = new StringBuilder();
        while (true) {
            if (position >= text.length()) throw error("Unfinished string");
            char c = text.charAt(position++);
            if (c == '"') return out.toString();
            if (c < 0x20) throw error("Control character in a string");
            if (c != '\\') {
                out.append(c);
                continue;
            }
            if (position >= text.length()) throw error("Unfinished string");
            char escape = text.charAt(position++);
            switch (escape) {
                case '"': out.append('"'); break;
                case '\\': out.append('\\'); break;
                case '/': out.append('/'); break;
                case 'b': out.append('\b'); break;
                case 'f': out.append('\f'); break;
                case 'n': out.append('\n'); break;
                case 'r': out.append('\r'); break;
                case 't': out.append('\t'); break;
                case 'u': out.append(hexCharacter()); break;
                default: throw error("Unknown escape \\" + escape);
            }
        }
    }

    private char hexCharacter() throws SyntaxException {
        if (position + 4 > text.length()) throw error("Unfinished \\u escape");
        int value = 0;
        for (int i = 0; i < 4; i++) {
            int digit = Character.digit(text.charAt(position++), 16);
            if (digit < 0) throw error("Bad \\u escape");
            value = value * 16 + digit;
        }
        return (char) value;
    }

    /** Follows the JSON number grammar exactly: no leading zeros, no "+", no ".5", no "5.". */
    private Double number() throws SyntaxException {
        int start = position;
        if (peek('-')) position++;
        if (peek('0')) {
            position++;
        } else if (!digits()) {
            throw error("Bad number");
        }
        if (peek('.')) {
            position++;
            if (!digits()) throw error("Bad number");
        }
        if (peek('e') || peek('E')) {
            position++;
            if (peek('+') || peek('-')) position++;
            if (!digits()) throw error("Bad number");
        }
        return Double.valueOf(text.substring(start, position));
    }

    private boolean digits() {
        int start = position;
        while (position < text.length() && text.charAt(position) >= '0' && text.charAt(position) <= '9') position++;
        return position > start;
    }

    private Object literal(String word, Object value) throws SyntaxException {
        if (!text.startsWith(word, position)) throw error("Unexpected word");
        position += word.length();
        return value;
    }

    private void enter() throws SyntaxException {
        if (++depth > MAX_DEPTH) throw error("Nested too deeply");
    }

    /** JSON allows only these four white space characters. */
    private void skipSpace() {
        while (position < text.length()) {
            char c = text.charAt(position);
            if (c != ' ' && c != '\t' && c != '\n' && c != '\r') return;
            position++;
        }
    }

    private boolean peek(char c) {
        return position < text.length() && text.charAt(position) == c;
    }

    private void expect(char c) throws SyntaxException {
        if (!peek(c)) throw error("Expected '" + c + "'");
        position++;
    }

    private SyntaxException error(String message) {
        return new SyntaxException(message, position);
    }

    /** Writes a value as compact JSON, as JavaScript's JSON.stringify does. Used in error messages. */
    static String stringify(Object value) {
        StringBuilder out = new StringBuilder();
        write(value, out);
        return out.toString();
    }

    private static void write(Object value, StringBuilder out) {
        if (value == NULL || value == null) {
            out.append("null");
        } else if (value instanceof Boolean) {
            out.append(value);
        } else if (value instanceof Double) {
            out.append(number((Double) value));
        } else if (value instanceof String) {
            quote((String) value, out);
        } else if (value instanceof List) {
            out.append('[');
            List<?> list = (List<?>) value;
            for (int i = 0; i < list.size(); i++) {
                if (i > 0) out.append(',');
                write(list.get(i), out);
            }
            out.append(']');
        } else {
            out.append('{');
            boolean first = true;
            for (Map.Entry<?, ?> entry : ((Map<?, ?>) value).entrySet()) {
                if (!first) out.append(',');
                first = false;
                quote((String) entry.getKey(), out);
                out.append(':');
                write(entry.getValue(), out);
            }
            out.append('}');
        }
    }

    /** JavaScript's number format: 2, 2.5, 1e-7, 1e+21. */
    private static String number(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return "null";
        if (value == Math.rint(value) && Math.abs(value) < 1e21) return Long.toString((long) value);
        String text = Double.toString(value);
        int e = text.indexOf('E');
        if (e < 0) return text;
        String mantissa = text.substring(0, e);
        if (mantissa.endsWith(".0")) mantissa = mantissa.substring(0, mantissa.length() - 2);
        String exponent = text.substring(e + 1);
        return mantissa + "e" + (exponent.startsWith("-") ? exponent : "+" + exponent);
    }

    private static void quote(String text, StringBuilder out) {
        out.append('"');
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            switch (c) {
                case '"': out.append("\\\""); break;
                case '\\': out.append("\\\\"); break;
                case '\n': out.append("\\n"); break;
                case '\r': out.append("\\r"); break;
                case '\t': out.append("\\t"); break;
                case '\b': out.append("\\b"); break;
                case '\f': out.append("\\f"); break;
                default:
                    if (c < 0x20) out.append(String.format("\\u%04x", (int) c));
                    else out.append(c);
            }
        }
        out.append('"');
    }
}
