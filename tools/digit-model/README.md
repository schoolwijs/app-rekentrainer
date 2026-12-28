# Digit model

`digit-model.js` reads one handwritten digit in plain JavaScript. It has no dependencies.

- `normalize(ink, w, h)` cuts out the ink and makes it 28x28. It returns `null` for an empty box. It ignores specks, and lines that lie in the outer 7% of the box. It is made for boxes of about 44 to 90 pixels.
- `read(input)` returns `digit`, `confidence`, `probs` and `sure`. `probs` has 11 values: the digits 0 to 9, and "this is no digit". `sure` means a confidence of at least 0.994.

## Make it again

You need git, curl, Node and Python 3.13. The download is a few hundred MB.

```bash
pip install -r requirements.txt
sh fetch.sh data
python train.py data 8 digit-model.js      # 8 = minutes on 4 cores
python measure.py data digit-model.js results.json
```

The seeds are fixed. TensorFlow uses several threads, so the weights can still differ a little between two runs. `STEPS=4600` sets the number of training steps by hand. This model used 4600.

## Data

| Source | Used for | Licence |
| - | - | - |
| [kensanata/numbers](https://github.com/kensanata/numbers): 16,994 digits of 29 adults, 21 of them in Switzerland | train, validate, test, with different writers | CC0 1.0 (LICENSE.md of the repository) |
| NIST Special Database 19: digits and letters, American writers | train (part 6), validate (part 7), test (part 4, high school pupils). Letters of parts 0 to 3 also train | **Check this.** The catalogue data.gov points to `nist.gov/open/license`. We could not open that page |
| [UCI Pendigits](https://archive.ics.uci.edu/dataset/81): 44 writers in Turkey, through the package `nsdr` of CRAN | train, test, with different writers | CC BY 4.0 (UCI). `nsdr` itself says GPL 2 or later |
| [Quick, Draw!](https://github.com/googlecreativelab/quickdraw-dataset) by Google: squiggles and zigzags | examples of "no digit" | CC BY 4.0 |
| `strokes.py`: digits in European styles, plus signs, ticks, mirrored digits | train, validate, test | our own |
| MNIST | **test only** | Usually given as CC BY-SA 3.0. We did not check it. No weight comes from it |

CC BY 4.0 allows this model in an app with CC BY-NC 4.0. Name UCI Pendigits (Alpaydin and Alimoglu) and Quick, Draw! (Google) in the app. To train without NIST, take `nist` and `letters` out of `MIX` in `train.py`, and give their share to the others. That model is not measured.

## Scores

The training did not see a digit of any test writer. It did see letters of some MNIST writers. "Photo" means: with random rotation, blur, low contrast, dirt and pieces of the border. "Sure" uses the threshold that was chosen on the validation sets.

| Test set | Digits | Right | Sure | Wrong among the sure |
| - | - | - | - | - |
| MNIST | 10000 | 98.5% | 47.4% | 0 (0.00%) |
| MNIST, photo | 10000 | 97.9% | 43.5% | 1 (0.02%) |
| European adults (kensanata) | 3877 | 97.6% | 65.6% | 1 (0.04%) |
| European adults (kensanata), photo | 3877 | 95.9% | 58.0% | 1 (0.04%) |
| NIST, high school | 7000 | 97.8% | 48.3% | 1 (0.03%) |
| NIST, high school, photo | 7000 | 96.8% | 45.3% | 1 (0.03%) |
| Pendigits | 3498 | 95.7% | 58.7% | 2 (0.10%) |
| Pendigits, photo | 3498 | 94.6% | 52.8% | 4 (0.22%) |
| Drawn by `strokes.py` | 4000 | 99.9% | 86.4% | 0 (0.00%) |
| Drawn by `strokes.py`, photo | 4000 | 99.5% | 81.6% | 0 (0.00%) |

| No digit | Boxes | Not sure, or refused |
| - | - | - |
| Letters (not those that look like a digit) | 3000 | 99.9% |
| Squiggles and zigzags | 3000 | 99.6% |
| Signs, ticks, mirrored digits, 1-or-7 | 3000 | 100.0% |
| Two digits in one box | 3000 | 99.9% |
| Crossed out | 3000 | 99.9% |
| One digit over another | 3000 | 98.2% |
| About half of the digit missing | 3000 | 96.0% |

Calibration on test photos: the expected error of the confidence is 0.9% (European adults (kensanata)), 0.9% (NIST, high school), 1.2% (MNIST), 1.0% (Pendigits).

Size: 126,073 bytes, 1,030,912 multiply-adds per digit. Time per digit: 3.0 ms in Node, 14 ms in Chromium with a 4 times slower processor, 21 ms with 6 times slower.
Python and JavaScript give the same digit in 394 of 394 test boxes. The largest difference in a probability is 6.4e-07.

## Not measured

- **Handwriting of children.** No open set of it was found. All real digits here are from adults and high school pupils. The child styles are drawn by `strokes.py`, and the model is tested on them with the same program that trains it. So those scores say little.
- Real photos of worksheets, a real phone, and Safari.
- A bare vertical line as a 1 gets a low confidence (0.80 for a perfect line), because half a digit can look the same.
- The model learns to doubt shapes between a 1 and a 7, and mirrored digits.
