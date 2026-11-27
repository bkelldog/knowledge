RF engineers use many types of units which are both unknown to the uninitiated and unintuitive to the intiate. Many learners get confused switching between *dB*, *dBm*, *dBi*, etc. Here we shall define each of these units and their interrelations.

## Bels (B)
The *bel* is a historical unit no longer used: its descendent the [[RF Units#Decibels (dB)|decibel]] is treated below. Yet the bel is helpful in understanding the decibel. The bel was defined at Bell Labs in the early 20th century as a way to define electrical power loss in telephone lines. It was defined as the base-10 logarithmic ratio of two power measurements,
$$
L=\log_{10}(\frac{P_1}{P_0})
$$


## Decibels (dB)
The fundamental unit of RF engineering is the decibel, abbreviated as *dB*. This "unit" is not a measurement of some physical quantity: the decibel is a logarithmic ratio of two numbers. As such it is dimensionless. A decibel measurement informs us "how much larger is A than B?", and for that reason it is useful for dealing with extremely small or extremely large numbers at the same time, since it places them on a [[logarithmic scale]]. In RF we use it to compare the power level of a signal against a reference signal's power. The formula is given as,
$$
L=\log_{10}(\frac{P_1}{P_0})
$$
where $L$ is the power level, $P_1$ is the power level of the signal being measured, and $P_0$ is a reference power level, typically 1 Watt.


# References
1. [Decibel—The Name for the Transmission Unit](https://www.worldradiohistory.com/Archive-Bell-System-Technical-Journal/20s/Bell-1929a.o.pdf) by W. H. Martin