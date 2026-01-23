"""
==============================================================================
Modal Audio Timestamper - SRT Generator
==============================================================================

A self-contained Modal serverless function that generates SRT subtitle files
from audio and transcript using Facebook's MMS (Massively Multilingual Speech)
forced alignment model.

DEPLOYMENT
----------
    modal deploy timestamp_audio_modal_consolidated.py

This deploys the `AudioToSRT` class as a serverless GPU function on Modal.

API REFERENCE
-------------
Class: AudioToSRT
    
    Method: generate_srt(audio_bytes, transcript, language) -> str
    
    Parameters:
        audio_bytes : bytes
            Audio file content as bytes. Supports any format that ffmpeg can
            decode (mp3, wav, m4a, flac, ogg, etc.)
        
        transcript : list[str]
            List of text segments to align with the audio. Each string in the
            list becomes one SRT entry with its own timestamp.
            Example: ["First sentence.", "Second sentence.", "Third sentence."]
        
        language : str
            Language name (e.g., "hindi", "telugu", "english") or ISO 639-3 code
            (e.g., "hin", "tel", "eng"). Falls back to English if not recognized.
            
            Supported languages include:
            - Indian: assamese, bengali, gujarati, hindi, kannada, malayalam,
                      marathi, odia, punjabi, tamil, telugu, urdu
            - Others: english, spanish, french, german, japanese, korean,
                      chinese, arabic, russian, portuguese
    
    Returns:
        str: SRT file content as a string, ready to save to a .srt file.

USAGE EXAMPLES
--------------
1. Remote call from Python (after deployment):

    import modal
    
    # Get the deployed function
    AudioToSRT = modal.Cls.lookup("audio-to-srt", "AudioToSRT")
    generator = AudioToSRT()
    
    # Read audio file
    with open("audio.mp3", "rb") as f:
        audio_bytes = f.read()
    
    # Define transcript (each item = one subtitle entry)
    transcript = [
        "First sentence of the audio.",
        "Second sentence of the audio.",
        "Third sentence of the audio.",
    ]
    
    # Generate SRT
    srt_content = generator.generate_srt.remote(
        audio_bytes=audio_bytes,
        transcript=transcript,
        language="english",
    )
    
    # Save to file
    with open("output.srt", "w", encoding="utf-8") as f:
        f.write(srt_content)

2. Local testing (without deployment):

    modal run timestamp_audio_modal_consolidated.py

3. Web endpoint integration (with Modal web endpoint):
   
   Add @modal.web_endpoint() decorator to create an HTTP API.

OUTPUT FORMAT
-------------
Standard SRT format:

    1
    00:00:00,180 --> 00:00:02,021
    First sentence of the audio.
    
    2
    00:00:02,061 --> 00:00:03,524
    Second sentence of the audio.
    
    3
    00:00:03,584 --> 00:00:05,890
    Third sentence of the audio.

TECHNICAL DETAILS
-----------------
- Model: Facebook MMS CTC Alignment (multilingual uroman)
- GPU: NVIDIA T4 (configurable)
- Audio: Converted to 16kHz mono WAV internally
- Timestamps: Strict boundaries (no silence padding)
- Container: Debian Slim + Python 3.11 + PyTorch 2.5

DEPENDENCIES (auto-installed in Modal container)
------------------------------------------------
- torch==2.5.0, torchaudio==2.5.0
- ffmpeg-python, uroman, halo, soundfile, numpy<2.0
- System: ffmpeg, perl (for uroman)

==============================================================================
"""

import modal
from pathlib import Path

# ==============================================================================
# EMBEDDED DATA: Punctuations list for text normalization
# ==============================================================================
PUNCTUATIONS_DATA = """	7355	INVALID UNICODE	0x81
	5265	INVALID UNICODE	0x90
\b	75	INVALID UNICODE	0x8
	31	INVALID UNICODE	0x8d
	3	INVALID UNICODE	0x94
	2	INVALID UNICODE	0x8f
\x1a	2	INVALID UNICODE	0x1a
	1	INVALID UNICODE	0x9d
	1	INVALID UNICODE	0x93
	1	INVALID UNICODE	0x92
	8647	INVALID UNICODE	0xe295
	6650	INVALID UNICODE	0xf21d
	6234	INVALID UNICODE	0xf62d
	4815	INVALID UNICODE	0xf173
	4789	INVALID UNICODE	0xe514
	4409	INVALID UNICODE	0xe293
	3881	INVALID UNICODE	0xf523
	3788	INVALID UNICODE	0xe233
	2448	INVALID UNICODE	0xf50f
	2177	INVALID UNICODE	0xe232
	1955	INVALID UNICODE	0xea7b
	1926	INVALID UNICODE	0xf172
	973	INVALID UNICODE	0xe290
	972	INVALID UNICODE	0xf519
	661	INVALID UNICODE	0xe292
	591	INVALID UNICODE	0xe328
	509	INVALID UNICODE	0xe2fa
	458	INVALID UNICODE	0xe234
	446	INVALID UNICODE	0xe043
	419	INVALID UNICODE	0xe040
	399	INVALID UNICODE	0xe2fb
	387	INVALID UNICODE	0xe32b
	381	INVALID UNICODE	0xe236
	374	INVALID UNICODE	0xf511
	314	INVALID UNICODE	0xe517
	296	INVALID UNICODE	0xe2fe
	293	INVALID UNICODE	0xe492
	291	INVALID UNICODE	0xf52d
	289	INVALID UNICODE	0xe2fc
	195	INVALID UNICODE	0xf521
	190	INVALID UNICODE	0xe516
	182	INVALID UNICODE	0xe041
	178	INVALID UNICODE	0xf529
	113	INVALID UNICODE	0xe2f9
	87	INVALID UNICODE	0xe2d9
	78	INVALID UNICODE	0xe32a
	76	INVALID UNICODE	0xe291
	74	INVALID UNICODE	0xe296
	66	INVALID UNICODE	0xe518
	52	INVALID UNICODE	0xe32c
	46	INVALID UNICODE	0xe2db
	41	INVALID UNICODE	0xe231
	34	INVALID UNICODE	0xf522
	33	INVALID UNICODE	0xf518
	32	INVALID UNICODE	0xf513
	27	INVALID UNICODE	0xe32d
	25	INVALID UNICODE	0xe32e
	23	INVALID UNICODE	0xe06b
	15	INVALID UNICODE	0xea01
	12	INVALID UNICODE	0xe294
	11	INVALID UNICODE	0xe203
	8	INVALID UNICODE	0xf218
	7	INVALID UNICODE	0xe070
	7	INVALID UNICODE	0xe013
	5	INVALID UNICODE	0xe2de
	4	INVALID UNICODE	0xe493
	3	INVALID UNICODE	0xf7e8
	3	INVALID UNICODE	0xf7d0
	3	INVALID UNICODE	0xe313
	2	INVALID UNICODE	0xe329
	2	INVALID UNICODE	0xe06d
	2	INVALID UNICODE	0xe003
	1	INVALID UNICODE	0xf50e
	1	INVALID UNICODE	0xf171
	1	INVALID UNICODE	0xe01d
⁯	71	NOMINAL DIGIT SHAPES	0x206f
⁠	3	WORD JOINER	0x2060
―	126545	HORIZONTAL BAR	0x2015
־	1028	HEBREW PUNCTUATION MAQAF	0x5be
)	98429	RIGHT PARENTHESIS	0x29
]	27108	RIGHT SQUARE BRACKET	0x5d
⌋	1567	RIGHT FLOOR	0x230b
〕	97	RIGHT TORTOISE SHELL BRACKET	0x3015
】	36	RIGHT BLACK LENTICULAR BRACKET	0x3011
﴾	14	ORNATE LEFT PARENTHESIS	0xfd3e
&	170517	AMPERSAND	0x26
།	106330	TIBETAN MARK SHAD	0xf0d
።	90203	ETHIOPIC FULL STOP	0x1362
፥	60484	ETHIOPIC COLON	0x1365
༌	60464	TIBETAN MARK DELIMITER TSHEG BSTAR	0xf0c
။	51567	MYANMAR SIGN SECTION	0x104b
/	46929	SOLIDUS	0x2f
၊	38042	MYANMAR SIGN LITTLE SECTION	0x104a
·	37985	MIDDLE DOT	0xb7
‸	36310	CARET	0x2038
*	34793	ASTERISK	0x2a
۔	32432	ARABIC FULL STOP	0x6d4
፤	31906	ETHIOPIC SEMICOLON	0x1364
၏	21519	MYANMAR SYMBOL GENITIVE	0x104f
។	20834	KHMER SIGN KHAN	0x17d4
꓾	15773	LISU PUNCTUATION COMMA	0xa4fe
᙮ 	13473	CANADIAN SYLLABICS FULL STOP	0x166e
꤯	12892	KAYAH LI SIGN SHYA	0xa92f
⵰	11478	TIFINAGH SEPARATOR MARK	0x2d70
꓿	11118	LISU PUNCTUATION FULL STOP	0xa4ff
॥	10763	DEVANAGARI DOUBLE DANDA	0x965
؞	10403	ARABIC TRIPLE DOT PUNCTUATION MARK	0x61e
၍	8936	MYANMAR SYMBOL COMPLETED	0x104d
·	8431	GREEK ANO TELEIA	0x387
†	7477	DAGGER	0x2020
၌	6632	MYANMAR SYMBOL LOCATIVE	0x104c
፣	5719	ETHIOPIC COMMA	0x1363
៖	5528	KHMER SIGN CAMNUC PII KUUH	0x17d6
꤮	4791	KAYAH LI SIGN CWI	0xa92e
※	3439	REFERENCE MARK	0x203b
፦	2727	ETHIOPIC PREFACE COLON	0x1366
•	1749	BULLET	0x2022
¶	1507	PILCROW SIGN	0xb6
၎	1386	MYANMAR SYMBOL AFOREMENTIONED	0x104e
﹖	1224	SMALL QUESTION MARK	0xfe56
;	975	GREEK QUESTION MARK	0x37e
…	827	HORIZONTAL ELLIPSIS	0x2026
%	617	PERCENT SIGN	0x25
・	468	KATAKANA MIDDLE DOT	0x30fb
༎ 	306	TIBETAN MARK NYIS SHAD	0xf0e
‡	140	DOUBLE DAGGER	0x2021
#	137	NUMBER SIGN	0x23
@	125	COMMERCIAL AT	0x40
፡	121	ETHIOPIC WORDSPACE	0x1361
៚	55	KHMER SIGN KOOMUUT	0x17da
៕	49	KHMER SIGN BARIYOOSAN	0x17d5
﹐	10	SMALL COMMA	0xfe50
༅	6	TIBETAN MARK CLOSING YIG MGO SGAB MA	0xf05
༄	6	TIBETAN MARK INITIAL YIG MGO MDUN MA	0xf04
．	2	FULLWIDTH FULL STOP	0xff0e
﹗	2	SMALL EXCLAMATION MARK	0xfe57
﹕	2	SMALL COLON	0xfe55
‰ 	2	PER MILLE SIGN	0x2030
･	1	HALFWIDTH KATAKANA MIDDLE DOT	0xff65
(	98504	LEFT PARENTHESIS	0x28
[	27245	LEFT SQUARE BRACKET	0x5b
⌊	1567	LEFT FLOOR	0x230a
〔	95	LEFT TORTOISE SHELL BRACKET	0x3014
【	36	LEFT BLACK LENTICULAR BRACKET	0x3010
﴿	14	ORNATE RIGHT PARENTHESIS	0xfd3f
_	4851	LOW LINE	0x5f
$	72	DOLLAR SIGN	0x24
€	14	EURO SIGN	0x20ac
£	2	POUND SIGN	0xa3
~	27462	TILDE	0x7e
=	11450	EQUALS SIGN	0x3d
|	8430	VERTICAL LINE	0x7c
−	3971	MINUS SIGN	0x2212
≫	1904	MUCH GREATER-THAN	0x226b
≪	1903	MUCH LESS-THAN	0x226a
+	1450	PLUS SIGN	0x2b
＜	345	FULLWIDTH LESS-THAN SIGN	0xff1c
＞	344	FULLWIDTH GREATER-THAN SIGN	0xff1e
¬	5	NOT SIGN	0xac
×	4	MULTIPLICATION SIGN	0xd7
→	2	RIGHTWARDS ARROW	0x2192
᙭	537	CANADIAN SYLLABICS CHI SIGN	0x166d
°	499	DEGREE SIGN	0xb0
႟	421	MYANMAR SYMBOL SHAN EXCLAMATION	0x109f
�	192	REPLACEMENT CHARACTER	0xfffd
⌟	54	BOTTOM RIGHT CORNER	0x231f
⌞	54	BOTTOM LEFT CORNER	0x231e
©	2	COPYRIGHT SIGN	0xa9
 	40	NARROW NO-BREAK SPACE	0x202f
 	1	SIX-PER-EM SPACE	0x2006
˜	40261	SMALL TILDE	0x2dc
^	6469	CIRCUMFLEX ACCENT	0x5e
¯	20	MACRON	0xaf
ˇ	191442	CARON	0x2c7
ⁿ	38144	SUPERSCRIPT LATIN SMALL LETTER N	0x207f
ـ	9440	ARABIC TATWEEL	0x640
ๆ	6766	THAI CHARACTER MAIYAMOK	0xe46
ៗ	3310	KHMER SIGN LEK TOO	0x17d7
々	678	IDEOGRAPHIC ITERATION MARK	0x3005
ໆ	430	LAO KO LA	0xec6
ー	319	KATAKANA-HIRAGANA PROLONGED SOUND MARK	0x30fc
ⁱ	137	SUPERSCRIPT LATIN SMALL LETTER I	0x2071
৷	11056	BENGALI CURRENCY NUMERATOR FOUR	0x9f7
⅓	26	VULGAR FRACTION ONE THIRD	0x2153
½	26	VULGAR FRACTION ONE HALF	0xbd
¼	4	VULGAR FRACTION ONE QUARTER	0xbc
⅟	1	FRACTION NUMERATOR ONE	0x215f
⁄	57	FRACTION SLASH	0x2044
"""

# ==============================================================================
# Modal Image Configuration
# ==============================================================================
timestamper_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("ffmpeg", "perl", "aria2", "git")
    .uv_pip_install(
        "torch==2.5.0",
        "torchaudio==2.5.0",
        "ffmpeg-python",
        "uroman",
        "halo",
        "soundfile",
        "numpy<2.0",
    )
    .run_commands(
        "aria2c -x 16 -s 16 -k 1M https://dl.fbaipublicfiles.com/mms/torchaudio/ctc_alignment_mling_uroman/model.pt -d /root -o ctc_alignment_mling_uroman_model.pt",
        "aria2c -x 16 -s 16 -k 1M https://dl.fbaipublicfiles.com/mms/torchaudio/ctc_alignment_mling_uroman/dictionary.txt -d /root -o ctc_alignment_mling_uroman_model.dict",
    )
)

app = modal.App("audio-to-srt", image=timestamper_image)


# ==============================================================================
# TEXT NORMALIZATION
# ==============================================================================
def get_norm_config():
    """Build normalization config."""
    import re

    basic_punc = r"\.\?,!:;{}\"'\[\]"
    zero_width_space = r"\u200B"
    zero_width_nonjoiner = r"\u200C"
    left_to_right_mark = r"\u200E"
    right_to_left_mark = r"\u200F"
    left_to_right_embedding = r"\u202A"
    pop_directional_formatting = r"\u202C"
    arabic_diacritics = r"\u064B-\u0652"
    arabic_subscript_alef = r"\u0656-\u0657"

    punct_pattern = ""
    for line in PUNCTUATIONS_DATA.strip().split("\n"):
        if line.strip():
            punc = line.split("\t")[0]
            if punc:
                punct_pattern += re.escape(punc)

    shared_punc = basic_punc + punct_pattern
    shared_del = (
        left_to_right_mark + zero_width_nonjoiner + arabic_subscript_alef
        + zero_width_space + arabic_diacritics + pop_directional_formatting
        + right_to_left_mark + left_to_right_embedding
    )
    shared_digits = r"\u0030-\u0039\u09e6-\u09ef\u0966-\u096f\u0b66-\u0b6f"

    return {
        "*": {
            "lower_case": True,
            "punc_set": shared_punc,
            "del_set": shared_del,
            "digit_set": shared_digits,
            "unicode_norm": "NFKC",
        }
    }


def text_normalize(text: str, iso_code: str):
    """Normalize text for alignment."""
    import re
    import unicodedata

    config = get_norm_config()["*"]
    text = unicodedata.normalize(config["unicode_norm"], text)
    text = text.lower()
    text = re.sub(r"\([^\)]*\d[^\)]*\)", " ", text)
    text = re.sub(r"[" + config["punc_set"] + "]", " ", text)
    text = re.sub(r"[" + config["del_set"] + "]", "", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


# ==============================================================================
# ALIGNMENT UTILITIES
# ==============================================================================
SAMPLING_FREQ = 16000
EMISSION_INTERVAL = 30
SPECIAL_ISOS_UROMAN = [
    "ara", "bel", "bul", "deu", "ell", "eng", "fas", "grc", "heb", "kaz",
    "kir", "lav", "lit", "mkd", "oss", "pnt", "pus", "rus", "srp", "tur",
    "uig", "ukr", "yid",
]


def get_uroman_tokens(texts: list, iso: str | None = None):
    """Convert texts to uroman tokens."""
    import os, re, subprocess, tempfile

    norm_file = tempfile.NamedTemporaryFile(delete=False)
    urom_file = tempfile.NamedTemporaryFile(delete=False)
    norm_file.close()
    urom_file.close()

    try:
        with open(norm_file.name, "w", encoding="utf-8") as f:
            f.write("\n".join(texts))

        cmd = ["uroman", "-i", norm_file.name, "-o", urom_file.name]
        if iso and iso in SPECIAL_ISOS_UROMAN:
            cmd.extend(["-l", iso])
        subprocess.run(cmd, check=True)

        result = []
        with open(urom_file.name, encoding="utf-8") as f:
            for line in f:
                line = " ".join(line.strip())
                line = re.sub(r"\s+", " ", line).strip().lower()
                line = re.sub(r"([^a-z' ])", " ", line)
                line = re.sub(r" +", " ", line).strip()
                result.append(line)
        return result
    finally:
        for p in [norm_file.name, urom_file.name]:
            if os.path.exists(p):
                os.remove(p)


class Segment:
    def __init__(self, label: str, start: int, end: int):
        self.label = label
        self.start = start
        self.end = end


def merge_repeats(path: list, idx_to_token: dict):
    i1, i2, segments = 0, 0, []
    while i1 < len(path):
        while i2 < len(path) and path[i1] == path[i2]:
            i2 += 1
        segments.append(Segment(idx_to_token[path[i1]], i1, i2 - 1))
        i1 = i2
    return segments


def get_spans(tokens: list, segments: list, max_pad: int = -1):
    """Get timing spans for each token. max_pad=0 means no padding."""
    import math

    ltr_idx, tok_idx, intervals = 0, 0, []
    sil = "<blank>"

    for seg_idx, seg in enumerate(segments):
        if tok_idx >= len(tokens):
            continue
        cur_token = tokens[tok_idx].split(" ")
        if seg.label == sil:
            continue
        if ltr_idx >= len(cur_token) or seg.label != cur_token[ltr_idx]:
            continue
        if ltr_idx == 0:
            start = seg_idx
        if ltr_idx == len(cur_token) - 1:
            intervals.append((start, seg_idx))
            ltr_idx, tok_idx = 0, tok_idx + 1
            while tok_idx < len(tokens) and not tokens[tok_idx]:
                intervals.append((seg_idx, seg_idx))
                tok_idx += 1
        else:
            ltr_idx += 1

    spans = []
    for idx, (start, end) in enumerate(intervals):
        span = segments[start:end + 1]

        # Skip all padding if max_pad is 0
        if max_pad == 0:
            spans.append(span)
            continue

        # Add padding at start
        if start > 0 and segments[start - 1].label == sil:
            prev = segments[start - 1]
            mid = (prev.start + prev.end) // 2
            pad_start = prev.start if idx == 0 else max(mid, prev.start + 2)
            if max_pad > 0:
                pad_start = max(pad_start, span[0].start - max_pad)
            if pad_start < span[0].start:
                span = [Segment(sil, pad_start, span[0].start)] + span

        # Add padding at end
        if end + 1 < len(segments) and segments[end + 1].label == sil:
            nxt = segments[end + 1]
            mid = (nxt.start + nxt.end) // 2
            pad_end = nxt.end if idx == len(intervals) - 1 else min(mid, nxt.end - 2)
            if max_pad > 0:
                pad_end = min(pad_end, span[-1].end + max_pad)
            if pad_end > span[-1].end:
                span = span + [Segment(sil, span[-1].end, pad_end)]

        spans.append(span)
    return spans


def generate_emissions(model, audio_file: str, device):
    """Generate CTC emissions from audio."""
    import ffmpeg
    import soundfile as sf
    import torch

    data, _ = sf.read(audio_file)
    waveform = torch.from_numpy(data).float()
    if waveform.ndim == 1:
        waveform = waveform.unsqueeze(0)
    else:
        waveform = waveform.t()
    waveform = waveform.to(device)

    total_duration = float(ffmpeg.probe(audio_file)["format"]["duration"])

    emissions_arr = []
    with torch.inference_mode():
        i = 0.0
        while i < total_duration:
            ctx = EMISSION_INTERVAL * 0.1
            start_t = max(i - ctx, 0)
            end_t = min(i + EMISSION_INTERVAL + ctx, total_duration)
            chunk = waveform[:, int(SAMPLING_FREQ * start_t):int(SAMPLING_FREQ * end_t)]

            out, _ = model(chunk)
            em = out[0]

            s_frame = int((i) * 50)
            e_frame = int((i + EMISSION_INTERVAL) * 50)
            offset = int(start_t * 50)
            em = em[s_frame - offset:e_frame - offset, :]
            emissions_arr.append(em)
            i += EMISSION_INTERVAL

    emissions = torch.cat(emissions_arr, dim=0).squeeze()
    emissions = torch.log_softmax(emissions, dim=-1)
    stride = float(waveform.size(1) * 1000 / emissions.size(0) / SAMPLING_FREQ)
    return emissions, stride


def get_alignments(audio_file: str, tokens: list, model, dictionary: dict, device):
    """Perform forced alignment."""
    import warnings
    import torch
    import torchaudio.functional as F

    emissions, stride = generate_emissions(model, audio_file, device)
    T, _ = emissions.size()
    emissions = torch.cat([emissions, torch.zeros(T, 1).to(device)], dim=1)

    token_indices = [dictionary[c] for c in " ".join(tokens).split(" ") if c in dictionary]
    blank = dictionary["<blank>"]
    targets = torch.tensor(token_indices, dtype=torch.int32).to(device)

    with warnings.catch_warnings():
        warnings.filterwarnings("ignore")
        path, _ = F.forced_align(
            emissions.unsqueeze(0),
            targets.unsqueeze(0),
            torch.tensor(emissions.shape[0]).unsqueeze(-1),
            torch.tensor(targets.shape[0]).unsqueeze(-1),
            blank=blank,
        )

    path = path.squeeze().to("cpu").tolist()
    return merge_repeats(path, {v: k for k, v in dictionary.items()}), stride


def load_model(model_path: str, dict_path: str, device):
    """Load MMS alignment model."""
    import torch
    from torchaudio.models import wav2vec2_model

    state = torch.load(model_path, map_location="cpu", weights_only=True)
    model = wav2vec2_model(
        extractor_mode="layer_norm",
        extractor_conv_layer_config=[
            (512, 10, 5), (512, 3, 2), (512, 3, 2), (512, 3, 2),
            (512, 3, 2), (512, 2, 2), (512, 2, 2),
        ],
        extractor_conv_bias=True,
        encoder_embed_dim=1024, encoder_projection_dropout=0.0,
        encoder_pos_conv_kernel=128, encoder_pos_conv_groups=16,
        encoder_num_layers=24, encoder_num_heads=16,
        encoder_attention_dropout=0.0, encoder_ff_interm_features=4096,
        encoder_ff_interm_dropout=0.1, encoder_dropout=0.0,
        encoder_layer_norm_first=True, encoder_layer_drop=0.1, aux_num_out=31,
    )
    model.load_state_dict(state)
    model.eval()

    with open(dict_path, encoding="utf-8") as f:
        dictionary = {l.strip(): i for i, l in enumerate(f.readlines())}

    return model, dictionary


# ==============================================================================
# SRT GENERATION
# ==============================================================================
def seconds_to_srt_time(seconds: float) -> str:
    """Convert seconds to SRT timestamp format (HH:MM:SS,mmm)."""
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    millis = int((seconds % 1) * 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"


def generate_srt(segments: list) -> str:
    """
    Generate SRT content from segments.
    Each segment is a dict with 'text', 'start', 'end' keys.
    """
    lines = []
    for i, seg in enumerate(segments, 1):
        start_time = seconds_to_srt_time(seg["start"])
        end_time = seconds_to_srt_time(seg["end"])
        lines.append(f"{i}")
        lines.append(f"{start_time} --> {end_time}")
        lines.append(seg["text"])
        lines.append("")
    return "\n".join(lines)


# ==============================================================================
# Language code mapping
# ==============================================================================
LANGUAGE_MAP = {
    "assamese": "asm", "bengali": "ben", "gujarati": "guj", "hindi": "hin",
    "kannada": "kan", "malayalam": "mal", "marathi": "mar", "odia": "ori",
    "oriya": "ori", "punjabi": "pan", "tamil": "tam", "telugu": "tel",
    "english": "eng", "urdu": "urd", "spanish": "spa", "french": "fra",
    "german": "deu", "japanese": "jpn", "korean": "kor", "chinese": "cmn",
    "arabic": "ara", "russian": "rus", "portuguese": "por",
    # Direct ISO codes
    "asm": "asm", "ben": "ben", "guj": "guj", "hin": "hin", "kan": "kan",
    "mal": "mal", "mar": "mar", "ori": "ori", "pan": "pan", "tam": "tam",
    "tel": "tel", "eng": "eng", "urd": "urd", "spa": "spa", "fra": "fra",
    "deu": "deu", "jpn": "jpn", "kor": "kor", "cmn": "cmn", "ara": "ara",
    "rus": "rus", "por": "por",
}


# ==============================================================================
# MODAL CLASS
# ==============================================================================
@app.cls(gpu="T4", max_inputs=1, timeout=600)
class AudioToSRT:
    @modal.enter()
    def load_model(self):
        """Load model on container startup."""
        import torch
        from halo import Halo

        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        spinner = Halo(text="Loading MMS Alignment Model...").start()

        self.model, self.dictionary = load_model(
            "/root/ctc_alignment_mling_uroman_model.pt",
            "/root/ctc_alignment_mling_uroman_model.dict",
            self.device,
        )
        self.dictionary["<star>"] = len(self.dictionary)
        self.model = self.model.to(self.device)

        spinner.succeed("Model loaded. Ready!")
        print("Model loaded successfully.")

    @modal.method()
    def generate_srt(
        self,
        audio_bytes: bytes,
        transcript: list[str],
        language: str,
    ) -> str:
        """
        Generate SRT subtitles from audio and transcript.

        Args:
            audio_bytes: Audio file bytes (any format ffmpeg supports)
            transcript: List of text segments to align
            language: Language name or ISO code (e.g., "hindi", "hin", "english", "eng")

        Returns:
            SRT file content as string
        """
        import tempfile
        import ffmpeg
        from halo import Halo

        # Resolve language code
        lang_code = LANGUAGE_MAP.get(language.lower(), "eng")
        print(f"Language: {language} -> {lang_code}")

        with tempfile.TemporaryDirectory() as tmpdir:
            temp_path = Path(tmpdir)
            spinner = Halo("Processing...").start()

            # Write and convert audio to 16kHz WAV
            input_audio = temp_path / "input.wav"
            with open(input_audio, "wb") as f:
                f.write(audio_bytes)

            wav_path = temp_path / "audio.wav"
            stream = ffmpeg.input(str(input_audio))
            stream = ffmpeg.output(stream, str(wav_path), acodec="pcm_s16le", ar=16000)
            ffmpeg.run(ffmpeg.overwrite_output(stream), cmd=["ffmpeg", "-loglevel", "error"])
            spinner.succeed("Audio converted to 16kHz WAV")

            # Normalize and romanize text
            norm_lines = [text_normalize(line.strip(), lang_code) for line in transcript]
            uroman_lines = get_uroman_tokens(norm_lines, lang_code)

            # Add star token for alignment
            uroman_lines = ["<star>"] + uroman_lines
            lines_with_star = ["<star>"] + transcript
            spinner.succeed(f"Text normalized ({len(transcript)} segments)")

            # Perform alignment
            spinner.text = "Aligning..."
            spinner.start()
            segments, stride = get_alignments(
                str(wav_path), uroman_lines, self.model, self.dictionary, self.device
            )
            spans = get_spans(uroman_lines, segments, max_pad=0)  # No padding
            spinner.succeed("Alignment complete")

            # Build result segments
            result_segments = []
            for i, text in enumerate(lines_with_star):
                if i == 0:  # Skip star token
                    continue
                span = spans[i]
                start_sec = round(span[0].start * stride / 1000, 3)
                end_sec = round(span[-1].end * stride / 1000, 3)
                result_segments.append({
                    "text": text,
                    "start": start_sec,
                    "end": end_sec,
                })

            # Generate SRT
            srt_content = generate_srt(result_segments)
            print(f"Generated SRT with {len(result_segments)} entries")
            return srt_content


# ==============================================================================
# LOCAL ENTRYPOINT FOR TESTING
# ==============================================================================
@app.local_entrypoint()
def main():
    """Test the SRT generator locally."""
    audio_path = Path(r"C:\Projects\Modal-Audio_Timestamper\predub.mp3")
    if not audio_path.exists():
        print(f"Error: {audio_path} not found")
        return

    with open(audio_path, "rb") as f:
        audio_bytes = f.read()

    # Example transcript - replace with your actual text
    transcript = [
        "ఈ ఫోన్స్ అన్నీ మనకి 30,000 రూపాయల లోపే వస్తున్నాయి.",
        "30,000 రూపాయల లోపు అసలు ఏ ఫోన్ కొనాలి?",
        "ఒకవేళ మీరు ఆటగాళ్లు, గేమ్స్ ఆడతారు,పొద్దున్న నుంచి సాయంత్రం దాకా మేము గేమింగ్ తప్పితే ఇంకేమీ ఆడము మా ఫోన్లో అనుకుంటే,",
        "రెండు ఫోన్స్ ఉన్నాయి అక్కడ ఆప్షన్స్.",
        "ఒకటి ఐకూ నియో టెన్, ఇంకొకటి వచ్చేసరికి పోకో ఎఫ్ సెవెన్.",
        "రెండూ 8s Gen 4 ప్రాసెసర్ తోనే వస్తున్నాయి.",
    ]

    generator = AudioToSRT()
    srt_content = generator.generate_srt.remote(
        audio_bytes=audio_bytes,
        transcript=transcript,
        language="telugu",
    )

    print("\n--- Generated SRT ---")
    print(srt_content)

    with open("output.srt", "w", encoding="utf-8") as f:
        f.write(srt_content)
    print("\nSaved to output.srt")
